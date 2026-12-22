# Soporte al Día

Bandeja para equipos pequeños que registran solicitudes de WhatsApp, correo y chat web. El agente anota un título, un canal, una prioridad y, si la tiene, una referencia al mensaje original. Puede buscar la solicitud, filtrar el listado y llevarla de abierta a resuelta. PostgreSQL conserva los tickets.

El MVP cubre el registro manual y el seguimiento. Las integraciones automáticas, las notificaciones y los permisos por rol quedan para después.

## Arranque

Con Docker en ejecución, ejecuta este comando desde la carpeta de entrega.

```sh
docker compose up --build
```

Abre [Soporte al Día](http://127.0.0.1:8080). Para otro puerto, por ejemplo `WEB_PORT=8081 docker compose up --build`. `docker compose down` detiene la aplicación y conserva los tickets en el volumen de PostgreSQL.

Este repositorio reúne el [backend](backend/README.md) y el [frontend](frontend/README.md) y conserva los commits originales de ambos. Cada servicio tiene su propio lockfile, Dockerfile y una copia del contrato versionado. `compose.yaml` arranca ambos servicios con PostgreSQL.

## Arranque local con PostgreSQL 17

Si Docker no está disponible, usa Node 22.12 o posterior, npm, Bash y PostgreSQL 17. Ejecuta el script desde la carpeta de entrega.

```sh
./arrancar-local.sh
```

Si el script no encuentra PostgreSQL, ejecútalo con `PG_BIN=/ruta/a/postgresql/17/bin ./arrancar-local.sh`. El script instala y compila el backend y el frontend, inicializa la base local y sirve la bandeja en el puerto 8080. Ctrl+C detiene los tres servicios. La base se conserva en `.local/postgres`. Puedes cambiar los puertos con `WEB_PORT` y `API_PORT`.

## Verificación

En instalaciones locales, usa Node 22.12 o posterior y npm. Los README de cada servicio incluyen las variables para arrancar con PostgreSQL y Vite. Mantén la aplicación en ejecución mientras corres las comprobaciones.

```sh
(cd backend && npm ci && npm run typecheck && npm run build && npm test)
(cd frontend && npm ci && npm run typecheck && npm run build)
(cd frontend && npx playwright install chromium && npm run test:e2e)
```

Para la integración de API, ejecuta `npm run test:integration` en `backend` con `TEST_DATABASE_URL` apuntando a una base de pruebas accesible. La suite crea y retira su propio esquema. Playwright acepta `PLAYWRIGHT_BASE_URL` y `PLAYWRIGHT_CHROME=1` para usar Chrome instalado.

| Requisito | Cómo demostrarlo | Dónde está |
| --- | --- | --- |
| TypeScript estricto | Ejecutar `npm run typecheck` en ambos servicios. | `backend/tsconfig.json`, `frontend/tsconfig.json` |
| Validación compartida | Enviar un título de un carácter desde el formulario y con POST directo. Playwright compara ambos mensajes. | `backend/contracts/src/index.ts`, `frontend/e2e/tickets.spec.ts` |
| Actualización optimista | La prueba retiene el PATCH, comprueba el estado provisional y entrega HTTP 500. Comprueba la restauración y el aviso. | `frontend/src/tickets/useTickets.ts`, prueba «revierte el avance optimista» |
| URL e historial | Abrir el enlace con filtros y página, navegar y usar Atrás. | `frontend/src/tickets/useTicketLocation.ts`, prueba «reproduce filtros y página» |
| Respuestas fuera de orden | Retener la primera consulta, responder la segunda y después completar la primera. Los resultados visibles siguen siendo los de la segunda. | `frontend/src/tickets/useTickets.ts`, prueba «conserva la búsqueda reciente» |
| Carga, error y vacío | Entregar respuestas controladas y comprobar que se puede reintentar. | Prueba «muestra carga, error recuperable y resultados vacíos» |
| Solo teclado | Crear, buscar y avanzar un ticket navegando con Tab y activando con Enter. | Prueba «crea, busca y resuelve un ticket real solo con el teclado» |
| Punta a punta y arranque | Arrancar los servicios y ejecutar Playwright. El flujo real termina en Resuelto y verifica el estado tras recargar. | `compose.yaml`, `frontend/e2e/tickets.spec.ts` |

## Decisiones técnicas

- **Contrato npm versionado.** El código fuente vive en `backend/contracts`. Cada servicio instala una copia idéntica del tarball con `npm ci`. La API y el formulario ejecutan la misma validación. Al cambiar el contrato, se regenera el paquete y se actualizan ambas copias y sus lockfiles.
- **URL para el listado.** Los filtros y la página se leen de la dirección. Cambiar un filtro vuelve a la primera página. El historial permite recuperar consultas anteriores.
- **Transición condicionada en PostgreSQL.** El cliente envía el estado que observó. El `UPDATE` incluye ese estado en su condición para que dos cambios simultáneos no se sobrescriban. NestJS comprueba las transiciones permitidas.
- **Fallo simulado en Playwright.** La respuesta HTTP se controla en la prueba, lo que permite observar la actualización optimista y la reversión de forma repetible.
- **Mismo origen para la interfaz y la API.** Vite en desarrollo y Nginx en Compose envían `/api` al backend. Compose espera a que PostgreSQL y la API estén listos antes de publicar la bandeja.

Antes de reunir ambos historiales, se verificó el arranque con `docker compose up --build --detach --wait` desde un volumen vacío. Pasaron seis pruebas Playwright con Chrome, dos unitarias y cuatro de integración HTTP contra PostgreSQL en Docker. El mismo ticket siguió resuelto tras ejecutar `docker compose down` y volver a levantar los tres contenedores con el volumen existente. También se verificó el arranque con `arrancar-local.sh` desde una base vacía.

Consulta el [manual de usuario](MANUAL.md) para recorrer el flujo con capturas.

## Uso de IA

Usé ChatGPT para redactar el plan, delimitar el alcance del MVP y organizar los requisitos técnicos. Usé Codex y sus agentes para implementar React, NestJS y PostgreSQL, preparar pruebas con Playwright y revisar la documentación.

Una corrección que pedí fue cambiar el empaquetado inicial. Codex había dejado el frontend y el backend en repositorios separados y el arranque y la documentación en una carpeta aparte. Pedí reunirlos en un solo repositorio de entrega conservando los commits de ambos.
