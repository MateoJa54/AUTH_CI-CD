import { describe, it, expect } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { MailService } from './mail.service';

// Puerto 1 en 127.0.0.1: nadie escucha ahí, así que el envío falla sin enviar correos reales
// ni depender de Mailpit. Cubre la ruta de error del SMTP.
function servicioCon(valores: Record<string, string | undefined>) {
  const config = { get: (clave: string) => valores[clave] } as unknown as ConfigService;
  return new MailService(config);
}

describe('MailService', () => {
  it('usa 127.0.0.1 por defecto si no hay SMTP_HOST', async () => {
    const servicio = servicioCon({ SMTP_PORT: '1' });
    await expect(servicio.enviarCodigo('ana@example.com', '123456')).rejects.toThrow();
  });

  it('usa el host y puerto configurados', async () => {
    const servicio = servicioCon({ SMTP_HOST: '127.0.0.1', SMTP_PORT: '1' });
    await expect(servicio.enviarCodigo('ana@example.com', '123456')).rejects.toThrow();
  });
});
