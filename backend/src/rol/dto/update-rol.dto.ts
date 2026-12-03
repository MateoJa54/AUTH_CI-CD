import { PartialType } from '@nestjs/mapped-types';
import { IsBoolean, ValidateIf } from 'class-validator';
import { CreateRolDto } from './create-rol.dto';

// Cambios parciales (PATCH /rol/:id). Un null en nombre se rechaza con 400.
export class UpdateRolDto extends PartialType(CreateRolDto, {
  skipNullProperties: false,
}) {
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  estado?: boolean;
}
