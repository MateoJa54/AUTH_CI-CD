import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { hash } from 'bcryptjs';
import { Persona } from '../persona/entities/persona.entity';
import { AuthService } from './auth.service';
import { CodigoService } from './codigo.service';
import { MailService } from './mail.service';
import { Usuario } from './entities/usuario.entity';
import { UsuarioRol } from './entities/usuario-rol.entity';
import { VerificacionUsuario } from './entities/verificacion-usuario.entity';
import { RegistroDto } from './dto/registro.dto';
import { VerificarDto } from './dto/verificar.dto';
import { LoginDto } from './dto/login.dto';

type Fn = (...args: unknown[]) => unknown;

const registroDto = {
  nombres: 'Ana',
  apellidos: 'Perez',
  identificacion: 'PRUEBA-001',
  correo: 'ana.prueba@example.com',
  username: 'ana.prueba',
  password: 'clave-prueba-123',
} as RegistroDto;

describe('AuthService', () => {
  let service: AuthService;
  let manager: Record<string, jest.Mock<Fn>>;
  let db: { transaction: jest.Mock<Fn>; query: jest.Mock<Fn> };
  let usuarios: { findOneBy: jest.Mock<Fn> };
  let jwt: { signAsync: jest.Mock<Fn> };
  let codigo: { generar: jest.Mock<Fn>; resumen: jest.Mock<Fn>; coincide: jest.Mock<Fn> };
  let mail: { enviarCodigo: jest.Mock<Fn> };

  beforeEach(() => {
    manager = {
      findOne: jest.fn<Fn>().mockResolvedValue(null),
      query: jest.fn<Fn>().mockResolvedValue([{ id_rol: 'rol-lector' }]),
      create: jest.fn<Fn>((_entidad: unknown, datos: unknown) => datos),
      save: jest.fn<Fn>(async (entidad: unknown, datos: unknown) => {
        if (entidad === Persona) return { ...(datos as object), id_persona: 'p1' };
        if (entidad === Usuario) return { ...(datos as object), id_usuario: 'u1' };
        return datos;
      }),
      update: jest.fn<Fn>().mockResolvedValue(undefined),
      getRepository: jest.fn<Fn>(),
    };
    db = {
      transaction: jest.fn<Fn>(async (cb: unknown) => (cb as Fn)(manager)),
      query: jest.fn<Fn>(),
    };
    usuarios = { findOneBy: jest.fn<Fn>() };
    jwt = { signAsync: jest.fn<Fn>().mockResolvedValue('token-prueba') };
    codigo = {
      generar: jest.fn<Fn>(() => '123456'),
      resumen: jest.fn<Fn>(() => 'a'.repeat(64)),
      coincide: jest.fn<Fn>(() => true),
    };
    mail = { enviarCodigo: jest.fn<Fn>().mockResolvedValue(undefined) };

    service = new AuthService(
      db as unknown as DataSource,
      usuarios as unknown as Repository<Usuario>,
      jwt as never,
      codigo as unknown as CodigoService,
      mail as unknown as MailService,
    );
  });

  describe('registrar', () => {
    it('crea persona, usuario y rol, y envía el código', async () => {
      const resultado = await service.registrar(registroDto);
      expect(resultado).toEqual({
        id_usuario: 'u1',
        verificado: false,
        correo_enviado: true,
        mensaje: 'Cuenta creada. Revisar Mailpit para obtener el código.',
      });
      expect(manager.save).toHaveBeenCalledWith(UsuarioRol, expect.anything());
      expect(manager.save).toHaveBeenCalledWith(VerificacionUsuario, expect.anything());
      expect(mail.enviarCodigo).toHaveBeenCalledWith(registroDto.correo, '123456');
    });

    it('usa telefono cuando viene en el DTO', async () => {
      await service.registrar({ ...registroDto, telefono: '0991234567' } as RegistroDto);
      expect(manager.create).toHaveBeenCalledWith(Persona, expect.objectContaining({ telefono: '0991234567' }));
    });

    it('informa si el correo no se pudo enviar', async () => {
      mail.enviarCodigo.mockRejectedValueOnce(new Error('SMTP caído'));
      const resultado = await service.registrar(registroDto);
      expect(resultado.correo_enviado).toBe(false);
      expect(resultado.mensaje).toContain('/auth/reenviar');
    });

    it('rechaza una identificación ya registrada', async () => {
      manager.findOne.mockResolvedValueOnce({ id_persona: 'x' });
      await expect(service.registrar(registroDto)).rejects.toThrow(ConflictException);
    });

    it('rechaza un username ya usado', async () => {
      manager.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce({ id_usuario: 'x' });
      await expect(service.registrar(registroDto)).rejects.toThrow(ConflictException);
    });

    it('falla si no existe el rol LECTOR', async () => {
      manager.query.mockResolvedValueOnce([]);
      await expect(service.registrar(registroDto)).rejects.toThrow(BadRequestException);
    });

    it('traduce la violación de unicidad de PostgreSQL (23505) a conflicto', async () => {
      manager.save.mockRejectedValueOnce(Object.assign(new Error('dup'), { code: '23505' }));
      await expect(service.registrar(registroDto)).rejects.toThrow(ConflictException);
    });

    it('relanza otros errores sin cambiarlos', async () => {
      manager.save.mockRejectedValueOnce(new Error('fallo inesperado'));
      await expect(service.registrar(registroDto)).rejects.toThrow('fallo inesperado');
    });
  });

  describe('reenviar', () => {
    it('responde sin revelar si el usuario existe', async () => {
      usuarios.findOneBy.mockResolvedValue(null);
      const resultado = await service.reenviar('nadie');
      expect(resultado.mensaje).toContain('pendiente');
      expect(db.transaction).not.toHaveBeenCalled();
    });

    it('no reenvía si el correo ya está verificado', async () => {
      usuarios.findOneBy.mockResolvedValue({ correo_verificado: true });
      await service.reenviar('ana.prueba');
      expect(db.transaction).not.toHaveBeenCalled();
    });

    it('invalida el código anterior y envía uno nuevo', async () => {
      usuarios.findOneBy.mockResolvedValue({ id_usuario: 'u1', id_persona: 'p1', correo_verificado: false });
      manager.findOne.mockResolvedValueOnce({ correo: 'ana.prueba@example.com' });
      await service.reenviar('ana.prueba');
      expect(manager.update).toHaveBeenCalledWith(VerificacionUsuario,
        { id_usuario: 'u1', usado: false }, { usado: true });
      expect(mail.enviarCodigo).toHaveBeenCalledWith('ana.prueba@example.com', '123456');
    });

    it('no envía correo si la persona no tiene correo registrado', async () => {
      usuarios.findOneBy.mockResolvedValue({ id_usuario: 'u1', id_persona: 'p1', correo_verificado: false });
      manager.findOne.mockResolvedValueOnce(null);
      await service.reenviar('ana.prueba');
      expect(mail.enviarCodigo).not.toHaveBeenCalled();
    });
  });

  describe('verificar', () => {
    const dto = { username: 'ana.prueba', codigo: '123456' } as VerificarDto;

    function prepararVerificacion(verificacion: Record<string, unknown> | null, usuario: Record<string, unknown> | null = {
      id_usuario: 'u1', username: 'ana.prueba', correo_verificado: false,
    }) {
      manager.findOne.mockResolvedValueOnce(usuario);
      const qb = {
        where: jest.fn<Fn>(() => qb),
        orderBy: jest.fn<Fn>(() => qb),
        setLock: jest.fn<Fn>(() => qb),
        getOne: jest.fn<Fn>().mockResolvedValue(verificacion),
      };
      manager.getRepository.mockReturnValue({ createQueryBuilder: () => qb });
      return qb;
    }

    const vigente = () => ({
      intentos: 0, usado: false, codigo_hash: 'h', vence_en: new Date(Date.now() + 60_000),
    });

    it('marca el correo como verificado con el código correcto', async () => {
      prepararVerificacion(vigente());
      const resultado = await service.verificar(dto);
      expect(resultado).toEqual({ mensaje: 'Correo verificado; ya puede iniciar sesión' });
      expect(manager.save).toHaveBeenCalledWith(expect.objectContaining({ usado: true }));
      expect(manager.save).toHaveBeenCalledWith(expect.objectContaining({ correo_verificado: true }));
    });

    it('rechaza un usuario inexistente', async () => {
      prepararVerificacion(null, null);
      await expect(service.verificar(dto)).rejects.toThrow(BadRequestException);
    });

    it('rechaza un correo que ya está verificado', async () => {
      prepararVerificacion(vigente(), { id_usuario: 'u1', correo_verificado: true });
      await expect(service.verificar(dto)).rejects.toThrow(BadRequestException);
    });

    it('rechaza cuando no hay verificación pendiente', async () => {
      prepararVerificacion(null);
      await expect(service.verificar(dto)).rejects.toThrow(BadRequestException);
    });

    it('rechaza cuando ya se agotaron los intentos', async () => {
      prepararVerificacion({ ...vigente(), intentos: 5 });
      await expect(service.verificar(dto)).rejects.toThrow(BadRequestException);
    });

    it('rechaza un código vencido', async () => {
      prepararVerificacion({ ...vigente(), vence_en: new Date(Date.now() - 1000) });
      await expect(service.verificar(dto)).rejects.toThrow(BadRequestException);
    });

    it('cuenta el intento fallido y rechaza un código incorrecto', async () => {
      codigo.coincide.mockReturnValueOnce(false);
      const verificacion = vigente();
      prepararVerificacion(verificacion);
      await expect(service.verificar(dto)).rejects.toThrow(BadRequestException);
      expect(verificacion.intentos).toBe(1);
      expect(manager.save).toHaveBeenCalledWith(verificacion);
    });
  });

  describe('login', () => {
    const dto = { username: 'ana.prueba', password: 'clave-correcta' } as LoginDto;

    it('rechaza un usuario que no existe', async () => {
      usuarios.findOneBy.mockResolvedValue(null);
      await expect(service.login(dto)).rejects.toThrow(UnauthorizedException);
    });

    it('rechaza una contraseña incorrecta', async () => {
      usuarios.findOneBy.mockResolvedValue({
        password_hash: await hash('otra-clave', 4), estado: true, correo_verificado: true,
      });
      await expect(service.login(dto)).rejects.toThrow('Credenciales inválidas');
    });

    it('rechaza una cuenta inactiva aunque la contraseña sea correcta', async () => {
      usuarios.findOneBy.mockResolvedValue({
        password_hash: await hash('clave-correcta', 4), estado: false, correo_verificado: true,
      });
      await expect(service.login(dto)).rejects.toThrow('Credenciales inválidas');
    });

    it('rechaza un correo no verificado', async () => {
      usuarios.findOneBy.mockResolvedValue({
        password_hash: await hash('clave-correcta', 4), estado: true, correo_verificado: false,
      });
      await expect(service.login(dto)).rejects.toThrow('Correo no verificado');
    });

    it('devuelve un JWT y los roles activos', async () => {
      usuarios.findOneBy.mockResolvedValue({
        id_usuario: 'u1', username: 'ana.prueba',
        password_hash: await hash('clave-correcta', 4), estado: true, correo_verificado: true,
      });
      db.query.mockResolvedValue([{ nombre: 'LECTOR' }]);
      const resultado = await service.login(dto);
      expect(jwt.signAsync).toHaveBeenCalledWith({ sub: 'u1', username: 'ana.prueba' });
      expect(resultado).toEqual({ access_token: 'token-prueba', token_type: 'Bearer', roles: ['LECTOR'] });
    });
  });

  describe('listarUsuarios', () => {
    it('devuelve las filas sin contraseña ni códigos', async () => {
      const filas = [{ id_usuario: 'u1', username: 'ana.prueba', correo_verificado: true }];
      db.query.mockResolvedValue(filas);
      await expect(service.listarUsuarios()).resolves.toEqual(filas);
      expect(db.query.mock.calls[0][0] as string).not.toContain('password_hash');
    });
  });
});
