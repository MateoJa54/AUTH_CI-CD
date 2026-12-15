import { jest, describe, it, expect } from '@jest/globals';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { configurarApp } from './bootstrap';

type Fn = (...args: unknown[]) => unknown;

describe('configurarApp', () => {
  it('registra un ValidationPipe global que rechaza campos no declarados', () => {
    const app = { useGlobalPipes: jest.fn<Fn>() };
    configurarApp(app as unknown as INestApplication);
    expect(app.useGlobalPipes).toHaveBeenCalledTimes(1);
    const pipe = app.useGlobalPipes.mock.calls[0][0];
    expect(pipe).toBeInstanceOf(ValidationPipe);
  });
});
