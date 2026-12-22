# Soporte al Día · Web

Bandeja React en TypeScript estricto para registrar, buscar y resolver solicitudes de soporte.

## Desarrollo local

Requiere Node 22.12 o posterior. La API debe estar accesible para crear y consultar tickets.

```sh
npm ci
npm run dev
```

Abre [la bandeja de desarrollo](http://127.0.0.1:5173). Vite reenvía `/api` a `http://127.0.0.1:3000` por defecto. Usa `API_PROXY_TARGET` al arrancar Vite para elegir otra API.

## Verificación

```sh
npm run typecheck
npm run build
npx playwright install chromium
PLAYWRIGHT_BASE_URL=http://127.0.0.1:5173 npm run test:e2e
```

La URL de Playwright por defecto es `http://127.0.0.1:8080` para la demo bajo Docker Compose. `PLAYWRIGHT_CHROME=1` usa Google Chrome instalado.

Para ver la reversión después de un HTTP 500:

```sh
npm run test:e2e -- --grep 'avance optimista' --headed
```

La prueba intercepta PATCH. Sostiene la respuesta mientras verifica el estado provisional, envía 500 y comprueba el estado restaurado y el mensaje de error.

## Decisiones

- `src/tickets/useTicketLocation.ts` lee filtros y página de la URL y mantiene la navegación Atrás y Adelante.
- `src/tickets/useTickets.ts` coordina consultas y mutaciones. Solo aplica resultados de la consulta vigente y restaura el estado original cuando falla un avance optimista.
- `src/tickets/ticketsApi.ts` concentra las solicitudes HTTP. El formulario valida con el paquete Zod incluido en `vendor/`. Para actualizarlo, copia el tarball versionado generado en el backend, ejecuta `npm install ./vendor/<archivo-nuevo>.tgz` y actualiza el lockfile.
