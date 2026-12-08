import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { CreateRolDto } from './dto/create-rol.dto';
import { Rol } from './entities/rol.entity';
import { RolService } from './rol.service';

// Función genérica para que los mocks acepten cualquier valor en mockResolvedValue.
type Fn = (...args: unknown[]) => unknown;

const ID = '550e8400-e29b-41d4-a716-446655440000';

const rolEjemplo: Rol = {
  id_rol: ID,
  nombre: 'PRUEBA-ADMIN',
  descripcion: 'Rol de prueba',
  estado: true,
};

const dtoEjemplo: CreateRolDto = {
  nombre: 'PRUEBA-ADMIN',
  descripcion: 'Rol de prueba',
};

function errorPostgres(code: string) {
  return new QueryFailedError('SQL', [], Object.assign(new Error('pg'), { code }));
}

describe('RolService', () => {
  let service: RolService;
  let repo: {
    create: jest.Mock<Fn>;
    save: jest.Mock<Fn>;
    find: jest.Mock<Fn>;
    findOneBy: jest.Mock<Fn>;
    update: jest.Mock<Fn>;
    delete: jest.Mock<Fn>;
  };

  beforeEach(async () => {
    repo = {
      create: jest.fn<Fn>(),
      save: jest.fn<Fn>(),
      find: jest.fn<Fn>(),
      findOneBy: jest.fn<Fn>(),
      update: jest.fn<Fn>(),
      delete: jest.fn<Fn>(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RolService,
        { provide: getRepositoryToken(Rol), useValue: repo },
      ],
    }).compile();

    service = module.get(RolService);
  });

  it('C01: crea y guarda un rol', async () => {
    // ARRANGE
    repo.create.mockReturnValue(rolEjemplo);
    repo.save.mockResolvedValue(rolEjemplo);

    // ACT
    const resultado = await service.create(dtoEjemplo);

    // ASSERT
    expect(repo.create).toHaveBeenCalledWith(dtoEjemplo);
    expect(repo.save).toHaveBeenCalledWith(rolEjemplo);
    expect(resultado).toEqual(rolEjemplo);
  });

  it('C02: rechaza un nombre duplicado con 409', async () => {
    // ARRANGE
    repo.create.mockReturnValue(rolEjemplo);
    repo.save.mockRejectedValue(errorPostgres('23505'));

    // ACT
    const accion = service.create(dtoEjemplo);

    // ASSERT
    await expect(accion).rejects.toThrow(ConflictException);
    expect(repo.save).toHaveBeenCalledTimes(1);
  });

  // ---------------------------------------------------------------- findAll
  it('C03: lista los roles existentes', async () => {
    // ARRANGE
    repo.find.mockResolvedValue([rolEjemplo]);

    // ACT
    const resultado = await service.findAll();

    // ASSERT
    expect(repo.find).toHaveBeenCalledWith({
      order: { nombre: 'ASC' },
    });
    expect(resultado).toEqual([rolEjemplo]);
  });

  it('C04: devuelve una lista vacía si no hay roles', async () => {
    // ARRANGE
    repo.find.mockResolvedValue([]);

    // ACT
    const resultado = await service.findAll();

    // ASSERT
    expect(resultado).toEqual([]);
    expect(repo.find).toHaveBeenCalledTimes(1);
  });

  // --------------------------------------------------------------- findOne
  it('C05: devuelve el rol de un UUID existente', async () => {
    // ARRANGE
    repo.findOneBy.mockResolvedValue(rolEjemplo);

    // ACT
    const resultado = await service.findOne(ID);

    // ASSERT
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_rol: ID });
    expect(resultado).toEqual(rolEjemplo);
  });

  it('C06: rechaza un ID que no existe', async () => {
    // ARRANGE
    repo.findOneBy.mockResolvedValue(null);

    // ACT
    const accion = service.findOne(ID);

    // ASSERT
    await expect(accion).rejects.toThrow(NotFoundException);
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_rol: ID });
  });

  // ---------------------------------------------------------------- update
  it('C07: actualiza la descripción y devuelve el rol', async () => {
    // ARRANGE
    const actualizado = Object.assign({}, rolEjemplo, {
      descripcion: 'Rol de prueba actualizado',
    });
    repo.update.mockResolvedValue({ affected: 1 });
    repo.findOneBy.mockResolvedValue(actualizado);

    // ACT
    const resultado = await service.update(ID, {
      descripcion: 'Rol de prueba actualizado',
    });

    // ASSERT
    expect(repo.update).toHaveBeenCalledWith(
      { id_rol: ID },
      { descripcion: 'Rol de prueba actualizado' },
    );
    expect(resultado.descripcion).toBe('Rol de prueba actualizado');
  });

  it('C08: rechaza actualizar un rol inexistente', async () => {
    // ARRANGE
    repo.update.mockResolvedValue({ affected: 0 });

    // ACT
    const accion = service.update(ID, { descripcion: 'Rol de prueba actualizado' });

    // ASSERT
    await expect(accion).rejects.toThrow(NotFoundException);
    expect(repo.findOneBy).not.toHaveBeenCalled();
  });

  // ---------------------------------------------------------------- remove
  it('C09: elimina un rol existente', async () => {
    // ARRANGE
    repo.delete.mockResolvedValue({ affected: 1 });

    // ACT
    const resultado = await service.remove(ID);

    // ASSERT
    expect(repo.delete).toHaveBeenCalledWith({ id_rol: ID });
    expect(resultado).toBeUndefined();
  });

  it('C10: rechaza eliminar un rol inexistente', async () => {
    // ARRANGE
    repo.delete.mockResolvedValue({ affected: 0 });

    // ACT
    const accion = service.remove(ID);

    // ASSERT
    await expect(accion).rejects.toThrow(NotFoundException);
    expect(repo.delete).toHaveBeenCalledWith({ id_rol: ID });
  });

  // ----------------------------------------------------------- adicionales
  // Fuera de los diez casos de la guía: cubren ramas propias de este servicio.
  describe('pruebas adicionales', () => {
    it('E01: rechaza un PATCH sin campos con 400', async () => {
      // ARRANGE (no hace falta configurar el repositorio)

      // ACT
      const accion = service.update(ID, {});

      // ASSERT
      await expect(accion).rejects.toThrow(BadRequestException);
      expect(repo.update).not.toHaveBeenCalled();
    });

    it('E02: rechaza eliminar un rol asignado a usuarios (409)', async () => {
      // ARRANGE
      repo.delete.mockRejectedValue(errorPostgres('23503'));

      // ACT
      const accion = service.remove(ID);

      // ASSERT
      await expect(accion).rejects.toThrow(ConflictException);
    });

    it('E03: rechaza actualizar con un nombre duplicado (409)', async () => {
      // ARRANGE
      repo.update.mockRejectedValue(errorPostgres('23505'));

      // ACT
      const accion = service.update(ID, { nombre: 'PRUEBA-ADMIN' });

      // ASSERT
      await expect(accion).rejects.toThrow(ConflictException);
    });

    it('E04: propaga los errores que no conoce', async () => {
      // ARRANGE
      repo.create.mockReturnValue(rolEjemplo);
      repo.save.mockRejectedValue(new Error('conexión perdida'));

      // ACT
      const accion = service.create(dtoEjemplo);

      // ASSERT
      await expect(accion).rejects.toThrow('conexión perdida');
    });
  });
});
