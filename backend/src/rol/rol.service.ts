import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { CreateRolDto } from './dto/create-rol.dto';
import { UpdateRolDto } from './dto/update-rol.dto';
import { Rol } from './entities/rol.entity';

// Códigos de error de PostgreSQL que se traducen a respuestas HTTP.
const PG_UNIQUE_VIOLATION = '23505';
const PG_FOREIGN_KEY_VIOLATION = '23503';

@Injectable()
export class RolService {
  constructor(
    @InjectRepository(Rol)
    private readonly roles: Repository<Rol>,
  ) {}

  async create(dto: CreateRolDto): Promise<Rol> {
    try {
      return await this.roles.save(this.roles.create(dto));
    } catch (error) {
      throw this.traducirError(error);
    }
  }

  findAll(): Promise<Rol[]> {
    return this.roles.find({ order: { nombre: 'ASC' } });
  }

  async findOne(id: string): Promise<Rol> {
    const rol = await this.roles.findOneBy({ id_rol: id });
    if (!rol) {
      throw new NotFoundException(`No existe el rol con id ${id}`);
    }
    return rol;
  }

  async update(id: string, dto: UpdateRolDto): Promise<Rol> {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('Debe enviar al menos un campo para actualizar');
    }
    // Un solo UPDATE ... WHERE: si la fila no existe, affected es 0 y se responde 404.
    let affected: number | undefined;
    try {
      ({ affected } = await this.roles.update({ id_rol: id }, dto));
    } catch (error) {
      throw this.traducirError(error);
    }
    if (!affected) {
      throw new NotFoundException(`No existe el rol con id ${id}`);
    }
    return this.findOne(id);
  }

  async remove(id: string): Promise<void> {
    let affected: number | null | undefined;
    try {
      ({ affected } = await this.roles.delete({ id_rol: id }));
    } catch (error) {
      throw this.traducirError(error);
    }
    if (!affected) {
      throw new NotFoundException(`No existe el rol con id ${id}`);
    }
  }

  private traducirError(error: unknown): unknown {
    if (error instanceof QueryFailedError) {
      const code = (error as QueryFailedError & { driverError?: { code?: string } })
        .driverError?.code;
      if (code === PG_UNIQUE_VIOLATION) {
        return new ConflictException('Ya existe un rol con ese nombre');
      }
      if (code === PG_FOREIGN_KEY_VIOLATION) {
        return new ConflictException(
          'El rol está asignado a usuarios y no se puede eliminar',
        );
      }
    }
    return error;
  }
}
