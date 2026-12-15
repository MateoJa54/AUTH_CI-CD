import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

type Fn = (...args: unknown[]) => unknown;

function contexto(usuario: unknown): ExecutionContext {
  return {
    getHandler: () => 'handler',
    getClass: () => 'clase',
    switchToHttp: () => ({ getRequest: () => ({ user: usuario }) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  let reflector: { getAllAndOverride: jest.Mock<Fn> };
  let guard: RolesGuard;

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn<Fn>() };
    guard = new RolesGuard(reflector as unknown as Reflector);
  });

  it('permite el acceso si la ruta no declara roles', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    expect(guard.canActivate(contexto(undefined))).toBe(true);
  });

  it('permite el acceso si la lista de roles está vacía', () => {
    reflector.getAllAndOverride.mockReturnValue([]);
    expect(guard.canActivate(contexto(undefined))).toBe(true);
  });

  it('permite el acceso si el usuario tiene un rol permitido', () => {
    reflector.getAllAndOverride.mockReturnValue(['ADMINISTRADOR']);
    expect(guard.canActivate(contexto({ roles: ['LECTOR', 'ADMINISTRADOR'] }))).toBe(true);
  });

  it('rechaza con 403 si el usuario no tiene ningún rol permitido', () => {
    reflector.getAllAndOverride.mockReturnValue(['ADMINISTRADOR']);
    expect(() => guard.canActivate(contexto({ roles: ['LECTOR'] }))).toThrow(ForbiddenException);
  });

  it('rechaza con 403 si la petición no trae usuario', () => {
    reflector.getAllAndOverride.mockReturnValue(['ADMINISTRADOR']);
    expect(() => guard.canActivate(contexto(undefined))).toThrow(ForbiddenException);
  });

  it('rechaza con 403 si el usuario no trae la lista de roles', () => {
    reflector.getAllAndOverride.mockReturnValue(['ADMINISTRADOR']);
    expect(() => guard.canActivate(contexto({}))).toThrow(ForbiddenException);
  });
});
