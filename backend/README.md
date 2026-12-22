# Soporte al Día · API

API NestJS en TypeScript estricto con PostgreSQL. Recibe solicitudes manuales de soporte y permite consultarlas y avanzar su estado.

## Desarrollo local

Requiere Node 22.12 o posterior y una base PostgreSQL 17 UTF-8 existente. Ejecuta desde el repo:

```sh
npm ci
npm run build
DATABASE_URL=postgresql://usuario:clave@127.0.0.1:5432/soporte npm start
```

La API escucha en el puerto 3000 por defecto. Configura `HOST` y `PORT` si necesitas cambiar la dirección. Aplica las migraciones SQL pendientes al iniciar y comprueba la conexión en `GET /api/health`.

## Rutas

| Método y ruta | Uso |
| --- | --- |
| `POST /api/tickets` | Crea un ticket abierto. Requiere `title`, `channel` y `priority`. Admite `reference`. |
| `GET /api/tickets` | Busca por `q`, filtra por `status` y `channel`, y pagina con `page`. Los filtros son opcionales y la página empieza en 1. |
| `PATCH /api/tickets/:id/status` | Recibe `expectedStatus` y `status`. Admite `open → in_progress → resolved`. |
| `GET /api/health` | Comprueba disponibilidad de la API y de PostgreSQL. |

Un error de validación responde 400 con mensajes por campo. Un avance incompatible con el flujo devuelve 422. Si el estado observado quedó desactualizado, la API responde 409.

## Verificación

```sh
npm run typecheck
npm run build
npm test
TEST_DATABASE_URL=postgresql://usuario:clave@127.0.0.1:5432/soporte_pruebas npm run test:integration
```

La integración crea un esquema temporal en la base indicada y lo retira al terminar. El usuario de PostgreSQL requiere permiso para crear ese esquema.

## Decisiones

- `src/tickets/tickets.controller.ts` traduce HTTP y usa el contrato Zod. `tickets.service.ts` aplica la regla de avance. `tickets.repository.ts` se encarga de SQL y de la condición por estado observado.
- `src/database/migrate.ts` ejecuta las migraciones ordenadas en una transacción y serializa el arranque de procesos que comparten un esquema.
- `contracts/` contiene la fuente del contrato. `vendor/` incluye la versión instalada por npm. Para cambiar el contrato, sube la versión de `contracts/package.json`, ejecuta `npm install`, `npm run build` y `npm pack --pack-destination ../vendor` dentro de `contracts/`. Instala el nuevo archivo con `npm install ./vendor/<archivo-nuevo>.tgz` en este repo y en el frontend después de copiarlo. Actualiza los lockfiles y retira el tarball anterior en ambos.
