import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AuthController } from './auth.controller';
import { AuthModule } from './auth.module';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { RolesGuard } from './roles.guard';
import { Usuario } from './entities/usuario.entity';
import { UsuarioRol } from './entities/usuario-rol.entity';
import { VerificacionUsuario } from './entities/verificacion-usuario.entity';

// En la aplicación real, DataSource lo provee TypeOrmModule.forRoot y ConfigService
// lo provee ConfigModule.forRoot; ambos son globales. Aquí se simulan con valores falsos.
@Global()
@Module({
  providers: [{ provide: DataSource, useValue: {} }],
  exports: [DataSource],
})
class DataSourceFalso {}

describe('AuthModule', () => {
  const secretoAnterior = process.env.JWT_SECRET;

  beforeEach(() => {
    process.env.JWT_SECRET = 'secreto-de-prueba';
  });

  afterEach(() => {
    if (secretoAnterior === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = secretoAnterior;
  });

  it('registra el controlador, el servicio, la estrategia JWT y el guard de roles', async () => {
    const modulo = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        DataSourceFalso,
        AuthModule,
      ],
    })
      .overrideProvider(getRepositoryToken(Usuario)).useValue({})
      .overrideProvider(getRepositoryToken(UsuarioRol)).useValue({})
      .overrideProvider(getRepositoryToken(VerificacionUsuario)).useValue({})
      .compile();
    expect(modulo.get(AuthController)).toBeInstanceOf(AuthController);
    expect(modulo.get(AuthService)).toBeInstanceOf(AuthService);
    expect(modulo.get(JwtStrategy)).toBeInstanceOf(JwtStrategy);
    expect(modulo.get(RolesGuard)).toBeInstanceOf(RolesGuard);
    await modulo.close();
  });
});
