import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module';

// Configuración común de la aplicación. Vive fuera de main.ts para poder probarla
// sin arrancar un servidor.
export function configurarApp(app: INestApplication): void {
  // Valida todos los DTO: descarta campos no declarados y responde 400
  // si llegan campos desconocidos o datos inválidos.
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
  );
}

export async function iniciar(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });
  configurarApp(app);
  await app.listen(process.env.PORT ?? 3000);
}
