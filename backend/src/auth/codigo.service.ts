import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomInt, timingSafeEqual } from 'crypto';

@Injectable()
export class CodigoService {
  constructor(private readonly config: ConfigService) {}

  generar(): string {
    return String(randomInt(0, 1_000_000)).padStart(6, '0');
  }

  resumen(codigo: string): string {
    return createHmac('sha256', this.config.getOrThrow<string>('OTP_PEPPER'))
      .update(codigo)
      .digest('hex');
  }

  coincide(codigo: string, resumen: string): boolean {
    if (!/^\d{6}$/.test(codigo) || !/^[a-f0-9]{64}$/.test(resumen)) return false;
    const calculado = Buffer.from(this.resumen(codigo), 'hex');
    const esperado = Buffer.from(resumen, 'hex');
    return timingSafeEqual(calculado, esperado);
  }
}