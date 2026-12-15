import { describe, it, expect } from '@jest/globals';
import { AppModule } from './app.module';

describe('AppModule', () => {
  it('se define como módulo raíz de la aplicación', () => {
    expect(AppModule).toBeDefined();
  });
});
