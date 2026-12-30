# API de autenticación con verificación por correo

[![CI](https://github.com/MateoJa54/AUTH_CI-CD/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/MateoJa54/AUTH_CI-CD/actions/workflows/ci.yml)

Backend en NestJS y PostgreSQL para registrar usuarios, confirmar su correo con un código de seis dígitos y controlar qué puede hacer cada rol. Cada cambio pasa por un pipeline con pruebas contra una base de datos real.

Es un proyecto académico de la ESPE. El caso de ejemplo es una biblioteca con lectores y administradores.

## Cómo funciona

1. La persona se registra. En una sola transacción se crean sus datos, su usuario, el rol `LECTOR` y el código de verificación. Si algo falla, no queda nada a medias.
2. Recibe el código por correo. Dura 10 minutos y admite 5 intentos.
3. Al confirmar el correo ya puede iniciar sesión y recibe un JWT válido por una hora.
4. En cada petición protegida se consultan la cuenta y sus roles en la base. Si se desactiva una cuenta, su token deja de servir en ese momento.

## Endpoints

| Método | Ruta | Acceso | Límite por minuto |
|---|---|---|---|
| POST | `/auth/registro` | Público | 3 |
| POST | `/auth/verificar` | Público | 8 |
| POST | `/auth/reenviar` | Público | 3 |
| POST | `/auth/login` | Público | 10 |
| GET | `/auth/perfil` | Con sesión | 60 |
| GET | `/auth/admin/usuarios` | `ADMINISTRADOR` | 60 |
| GET, POST | `/persona`, `/rol` | `ADMINISTRADOR` | 60 |
| GET, PATCH, DELETE | `/persona/:id`, `/rol/:id` | `ADMINISTRADOR` | 60 |

## Decisiones de seguridad

- Las contraseñas se guardan con bcrypt (costo 12). Los códigos se guardan como HMAC-SHA256 y se comparan en tiempo constante.
- Los intentos fallidos se cuentan con la fila bloqueada, para que dos peticiones simultáneas no se salten el límite.
- El reenvío responde lo mismo exista o no la cuenta, así no sirve para averiguar usuarios.
- Los campos que no están en el DTO se rechazan con un 400.
- TypeORM no modifica las tablas. El esquema está en SQL, en la carpeta `database/`.

## Ejecutarlo en tu equipo

Necesitas Docker y Node.js 26.5 (la versión que usa el CI).

Clona el repositorio y crea un archivo `.env` en la raíz:

```env
POSTGRES_PASSWORD=elige_una_clave
JWT_SECRET=una_clave_larga_y_aleatoria
OTP_PEPPER=otra_clave_larga_y_aleatoria
```

Levanta la base de datos y un buzón de correo local:

```bash
docker compose up -d
docker run -d --name mailpit -p 1025:1025 -p 8025:8025 axllent/mailpit
```

Crea las tablas y los roles:

```bash
docker exec -i biblioteca-postgres psql -U biblioteca -d biblioteca_db < database/01_schema.sql
docker exec -i biblioteca-postgres psql -U biblioteca -d biblioteca_db < database/02_auth.sql
```

Arranca la API:

```bash
cd backend
npm ci
npm run build
npm run start:prod
```

Queda en `http://localhost:3000` y los correos se ven en `http://localhost:8025`.

### Pruébalo

```bash
curl -X POST localhost:3000/auth/registro -H 'Content-Type: application/json' \
  -d '{"nombres":"Ana","apellidos":"Prueba","identificacion":"DEMO-001","correo":"ana@example.test","username":"ana.demo","password":"ClaveDemo2026"}'
```

Copia el código que llega a Mailpit y confírmalo:

```bash
curl -X POST localhost:3000/auth/verificar -H 'Content-Type: application/json' \
  -d '{"username":"ana.demo","codigo":"123456"}'
```

Inicia sesión:

```bash
curl -X POST localhost:3000/auth/login -H 'Content-Type: application/json' \
  -d '{"username":"ana.demo","password":"ClaveDemo2026"}'
```

Con ese token, `/auth/perfil` responde 200 y `/persona` responde 403, porque Ana es lectora.

## Pruebas y CI

Hay 97 pruebas: 85 unitarias, 4 de integración de los servicios con PostgreSQL y 8 que recorren la API por HTTP con una base real.

Las unitarias se ejecutan así, desde `backend/`:

```bash
npm test -- --testPathIgnorePatterns integration
```

GitHub Actions corre en cada push a `Desarrollo`, `Pruebas` y `master`, y en los pull requests hacia las dos últimas:

1. ESLint, pruebas de los servicios con cobertura y compilación.
2. Integración de Persona y Rol con PostgreSQL 17.
3. Recorrido HTTP completo: registro, verificación, login y permisos.

## Estructura

```
backend/src/auth      registro, códigos, JWT y permisos por rol
backend/src/persona   CRUD de personas
backend/src/rol       CRUD de roles
backend/test          pruebas por HTTP
database              esquema y migración en SQL
.github/workflows     pipeline de CI
```

## Qué le falta

- Renovar la sesión sin volver a iniciarla (refresh tokens).
- Documentar los endpoints con OpenAPI.
- Incluir Mailpit en `docker-compose.yml`.

## Autor

Mateo Iza, estudiante de Ingeniería de Software en la ESPE. [LinkedIn](https://www.linkedin.com/in/mateo-iza-133344369)
