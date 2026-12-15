import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RegistroDto } from './dto/registro.dto';
import { VerificarDto } from './dto/verificar.dto';
import { LoginDto } from './dto/login.dto';

type Fn = (...args: unknown[]) => unknown;

describe('AuthController', () => {
  let controller: AuthController;
  let service: Record<'registrar' | 'verificar' | 'reenviar' | 'login' | 'listarUsuarios', jest.Mock<Fn>>;

  beforeEach(() => {
    service = {
      registrar: jest.fn<Fn>().mockResolvedValue({ ok: 'registro' }),
      verificar: jest.fn<Fn>().mockResolvedValue({ ok: 'verificar' }),
      reenviar: jest.fn<Fn>().mockResolvedValue({ ok: 'reenviar' }),
      login: jest.fn<Fn>().mockResolvedValue({ ok: 'login' }),
      listarUsuarios: jest.fn<Fn>().mockResolvedValue([{ username: 'ana' }]),
    };
    controller = new AuthController(service as unknown as AuthService);
  });

  it('registro delega en el servicio', async () => {
    const dto = {} as RegistroDto;
    await expect(controller.registro(dto)).resolves.toEqual({ ok: 'registro' });
    expect(service.registrar).toHaveBeenCalledWith(dto);
  });

  it('verificar delega en el servicio', async () => {
    const dto = {} as VerificarDto;
    await expect(controller.verificar(dto)).resolves.toEqual({ ok: 'verificar' });
    expect(service.verificar).toHaveBeenCalledWith(dto);
  });

  it('reenviar pasa solo el username al servicio', async () => {
    await expect(controller.reenviar({ username: 'ana' })).resolves.toEqual({ ok: 'reenviar' });
    expect(service.reenviar).toHaveBeenCalledWith('ana');
  });

  it('login delega en el servicio', async () => {
    const dto = {} as LoginDto;
    await expect(controller.login(dto)).resolves.toEqual({ ok: 'login' });
    expect(service.login).toHaveBeenCalledWith(dto);
  });

  it('perfil devuelve el usuario que dejó el guard en la petición', () => {
    const usuario = { id_usuario: 'u1', roles: ['LECTOR'] };
    expect(controller.perfil({ user: usuario })).toBe(usuario);
  });

  it('usuarios lista los usuarios desde el servicio', async () => {
    await expect(controller.usuarios()).resolves.toEqual([{ username: 'ana' }]);
    expect(service.listarUsuarios).toHaveBeenCalled();
  });
});
