import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { JwtStrategy } from './jwt.strategy';

type Fn = (...args: unknown[]) => unknown;

describe('JwtStrategy', () => {
  let db: { query: jest.Mock<Fn> };
  let strategy: JwtStrategy;

  beforeEach(() => {
    db = { query: jest.fn<Fn>() };
    const config = { getOrThrow: () => 'secreto-de-prueba' } as unknown as ConfigService;
    strategy = new JwtStrategy(config, db as unknown as DataSource);
  });

  it('acepta una cuenta activa y devuelve su id y roles actuales', async () => {
    db.query.mockResolvedValue([{ activo: true, roles: ['LECTOR', 'ADMINISTRADOR'] }]);
    await expect(strategy.validate({ sub: 'u1' })).resolves.toEqual({
      id_usuario: 'u1',
      roles: ['LECTOR', 'ADMINISTRADOR'],
    });
  });

  it('rechaza un token cuyo usuario ya no existe', async () => {
    db.query.mockResolvedValue([]);
    await expect(strategy.validate({ sub: 'ya-no-existe' })).rejects.toThrow(UnauthorizedException);
  });

  it('rechaza una cuenta desactivada', async () => {
    db.query.mockResolvedValue([{ activo: false, roles: ['LECTOR'] }]);
    await expect(strategy.validate({ sub: 'u1' })).rejects.toThrow('Cuenta no activa');
  });
});
