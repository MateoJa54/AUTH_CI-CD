import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

// Datos que se aceptan al crear un rol (POST /rol).
export class CreateRolDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  nombre: string;

  // descripcion admite NULL en la tabla.
  @IsOptional()
  @IsString()
  @MaxLength(255)
  descripcion?: string | null;
}
