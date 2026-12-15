import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { QueryFailedError, Repository } from 'typeorm';
import { Persona } from './entities/persona.entity';
import { PersonaService } from './persona.service';

type Fn = (...args: unknown[]) => unknown;

// Error de PostgreSQL con un código que el servicio no traduce: debe propagarse tal cual.
function errorSinTraduccion() {
  return new QueryFailedError('SQL', [], Object.assign(new Error('pg'), { code: '99999' }));
}

describe('PersonaService: errores no traducidos', () => {
  let repo: { delete: jest.Mock<Fn> };
  let service: PersonaService;

  beforeEach(() => {
    repo = { delete: jest.fn<Fn>() };
    service = new PersonaService(repo as unknown as Repository<Persona>);
  });

  it('deja pasar un QueryFailedError sin código conocido', async () => {
    repo.delete.mockRejectedValue(errorSinTraduccion());
    await expect(service.remove('550e8400-e29b-41d4-a716-446655440000')).rejects.toBeInstanceOf(QueryFailedError);
  });
});
