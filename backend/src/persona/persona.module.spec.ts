import { describe, it, expect } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Persona } from './entities/persona.entity';
import { PersonaController } from './persona.controller';
import { PersonaModule } from './persona.module';
import { PersonaService } from './persona.service';

describe('PersonaModule', () => {
  it('registra controlador y servicio con su repositorio', async () => {
    const modulo = await Test.createTestingModule({ imports: [PersonaModule] })
      .overrideProvider(getRepositoryToken(Persona)).useValue({})
      .compile();
    expect(modulo.get(PersonaController)).toBeInstanceOf(PersonaController);
    expect(modulo.get(PersonaService)).toBeInstanceOf(PersonaService);
    await modulo.close();
  });
});
