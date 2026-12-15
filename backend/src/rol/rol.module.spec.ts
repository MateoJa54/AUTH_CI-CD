import { describe, it, expect } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Rol } from './entities/rol.entity';
import { RolController } from './rol.controller';
import { RolModule } from './rol.module';
import { RolService } from './rol.service';

describe('RolModule', () => {
  it('registra controlador y servicio con su repositorio', async () => {
    const modulo = await Test.createTestingModule({ imports: [RolModule] })
      .overrideProvider(getRepositoryToken(Rol)).useValue({})
      .compile();
    expect(modulo.get(RolController)).toBeInstanceOf(RolController);
    expect(modulo.get(RolService)).toBeInstanceOf(RolService);
    await modulo.close();
  });
});
