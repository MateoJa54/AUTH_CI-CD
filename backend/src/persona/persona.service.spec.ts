import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { CreatePersonaDto } from './dto/create-persona.dto';
import { Persona } from './entities/persona.entity';
import { PersonaService } from './persona.service';

// Función genérica para que los mocks acepten cualquier valor en mockResolvedValue.
type Fn = (...args: any[]) => any;

const ID = '550e8400-e29b-41d4-a716-446655440000';

const personaEjemplo: Persona = {
  id_persona: ID,
  nombres: 'Ana',
  apellidos: 'Perez',
  identificacion: 'PRUEBA-001',
  correo: 'ana.prueba@example.com',
  telefono: '0991234567',
  estado: true,
};

const dtoEjemplo: CreatePersonaDto = {
  nombres: 'Ana',
  apellidos: 'Perez',
  identificacion: 'PRUEBA-001',
  correo: 'ana.prueba@example.com',
  telefono: '0991234567',
};

// Simula el error que lanza PostgreSQL (23505 = único, 23503 = clave foránea).
function errorPostgres(code: string) {
  return new QueryFailedError('SQL', [], Object.assign(new Error('pg'), { code }));
}

describe('PersonaService', () => {
  let service: PersonaService;
  // Repositorio simulado: solo los métodos que PersonaService usa realmente.
  let repo: {
    create: jest.Mock<Fn>;
    save: jest.Mock<Fn>;
    find: jest.Mock<Fn>;
    findOneBy: jest.Mock<Fn>;
    update: jest.Mock<Fn>;
    delete: jest.Mock<Fn>;
  };

  // Mocks nuevos antes de cada caso: ninguna prueba contamina a otra.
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
        PersonaService,
        { provide: getRepositoryToken(Persona), useValue: repo },
      ],
    }).compile();

    service = module.get(PersonaService);
  });

  // ---------------------------------------------------------------- create
  it('C01: crea y guarda una persona', async () => {
    // ARRANGE
    repo.create.mockReturnValue(personaEjemplo);
    repo.save.mockResolvedValue(personaEjemplo);

    // ACT
    const resultado = await service.create(dtoEjemplo);

    // ASSERT
    expect(repo.create).toHaveBeenCalledWith(dtoEjemplo);
    expect(repo.save).toHaveBeenCalledWith(personaEjemplo);
    expect(resultado).toEqual(personaEjemplo);
  });

  it('C02: rechaza una identificación duplicada con 409', async () => {
    // ARRANGE
    repo.create.mockReturnValue(personaEjemplo);
    repo.save.mockRejectedValue(errorPostgres('23505'));

    // ACT
    const accion = service.create(dtoEjemplo);

    // ASSERT
    await expect(accion).rejects.toThrow(ConflictException);
    expect(repo.save).toHaveBeenCalledTimes(1);
  });

  // --------------------------------------------------------------- findAll
  it('C03: lista las personas existentes', async () => {
    // ARRANGE
    repo.find.mockResolvedValue([personaEjemplo]);

    // ACT
    const resultado = await service.findAll();

    // ASSERT
    expect(repo.find).toHaveBeenCalledWith({
      order: { apellidos: 'ASC', nombres: 'ASC' },
    });
    expect(resultado).toEqual([personaEjemplo]);
  });

  it('C04: devuelve una lista vacía si no hay personas', async () => {
    // ARRANGE
    repo.find.mockResolvedValue([]);

    // ACT
    const resultado = await service.findAll();

    // ASSERT
    expect(resultado).toEqual([]);
    expect(repo.find).toHaveBeenCalledTimes(1);
  });

  // --------------------------------------------------------------- findOne
  it('C05: devuelve la persona de un UUID existente', async () => {
    // ARRANGE
    repo.findOneBy.mockResolvedValue(personaEjemplo);

    // ACT
    const resultado = await service.findOne(ID);

    // ASSERT
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_persona: ID });
    expect(resultado).toEqual(personaEjemplo);
  });

  it('C06: rechaza un ID que no existe', async () => {
    // ARRANGE
    repo.findOneBy.mockResolvedValue(null);

    // ACT
    const accion = service.findOne(ID);

    // ASSERT
    await expect(accion).rejects.toThrow(NotFoundException);
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_persona: ID });
  });

  // ---------------------------------------------------------------- update
  it('C07: actualiza el teléfono y devuelve la persona', async () => {
    // ARRANGE
    const actualizada = Object.assign({}, personaEjemplo, {
      telefono: '0987654321',
    });
    repo.update.mockResolvedValue({ affected: 1 });
    repo.findOneBy.mockResolvedValue(actualizada);

    // ACT
    const resultado = await service.update(ID, { telefono: '0987654321' });

    // ASSERT
    expect(repo.update).toHaveBeenCalledWith(
      { id_persona: ID },
      { telefono: '0987654321' },
    );
    expect(resultado.telefono).toBe('0987654321');
  });

  it('C08: rechaza actualizar una persona inexistente', async () => {
    // ARRANGE
    repo.update.mockResolvedValue({ affected: 0 });

    // ACT
    const accion = service.update(ID, { telefono: '0987654321' });

    // ASSERT
    await expect(accion).rejects.toThrow(NotFoundException);
    expect(repo.findOneBy).not.toHaveBeenCalled();
  });

  // ---------------------------------------------------------------- remove
  it('C09: elimina una persona existente', async () => {
    // ARRANGE
    repo.delete.mockResolvedValue({ affected: 1 });

    // ACT
    const resultado = await service.remove(ID);

    // ASSERT
    expect(repo.delete).toHaveBeenCalledWith({ id_persona: ID });
    expect(resultado).toBeUndefined();
  });

  it('C10: rechaza eliminar una persona inexistente', async () => {
    // ARRANGE
    repo.delete.mockResolvedValue({ affected: 0 });

    // ACT
    const accion = service.remove(ID);

    // ASSERT
    await expect(accion).rejects.toThrow(NotFoundException);
    expect(repo.delete).toHaveBeenCalledWith({ id_persona: ID });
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

    it('E02: rechaza eliminar una persona con usuario asociado (409)', async () => {
      // ARRANGE
      repo.delete.mockRejectedValue(errorPostgres('23503'));

      // ACT
      const accion = service.remove(ID);

      // ASSERT
      await expect(accion).rejects.toThrow(ConflictException);
    });

    it('E03: rechaza actualizar con una identificación duplicada (409)', async () => {
      // ARRANGE
      repo.update.mockRejectedValue(errorPostgres('23505'));

      // ACT
      const accion = service.update(ID, { identificacion: 'PRUEBA-001' });

      // ASSERT
      await expect(accion).rejects.toThrow(ConflictException);
    });

    it('E04: propaga los errores que no conoce', async () => {
      // ARRANGE
      repo.create.mockReturnValue(personaEjemplo);
      repo.save.mockRejectedValue(new Error('conexión perdida'));

      // ACT
      const accion = service.create(dtoEjemplo);

      // ASSERT
      await expect(accion).rejects.toThrow('conexión perdida');
    });
  });
});
