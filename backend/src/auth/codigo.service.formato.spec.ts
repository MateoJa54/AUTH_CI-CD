import { describe, it, expect } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { CodigoService } from './codigo.service';

describe('CodigoService: validación de formato', () => {
  const service = new CodigoService({
    getOrThrow: () => 'semilla-solo-de-pruebas-con-suficiente-longitud',
  } as unknown as ConfigService);

  it('U04 rechaza un código con formato inválido aunque el resumen sea correcto', () => {
    const resumen = service.resumen('123456');
    expect(service.coincide('12345', resumen)).toBe(false);
    expect(service.coincide('1234567', resumen)).toBe(false);
    expect(service.coincide('abcdef', resumen)).toBe(false);
  });

  it('U05 rechaza un resumen con formato inválido', () => {
    expect(service.coincide('123456', 'no-es-hex')).toBe(false);
  });
});
