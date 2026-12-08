import { Test, TestingModule } from '@nestjs/testing';
import { RolController } from './rol.controller';
import { RolService } from './rol.service';

describe('RolController', () => {
  let controller: RolController;
  const service = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RolController],
      providers: [{ provide: RolService, useValue: service }],
    }).compile();

    controller = module.get(RolController);
  });

  it('delega cada operación en el servicio', async () => {
    const id = '3f6c2b9e-8a1d-4c7e-9b2a-1d5e6f7a8b9c';
    await controller.findAll();
    await controller.findOne(id);
    await controller.update(id, { descripcion: 'Rol de prueba actualizado' });
    await controller.remove(id);

    expect(service.findAll).toHaveBeenCalled();
    expect(service.findOne).toHaveBeenCalledWith(id);
    expect(service.update).toHaveBeenCalledWith(id, {
      descripcion: 'Rol de prueba actualizado',
    });
    expect(service.remove).toHaveBeenCalledWith(id);
  });
});
