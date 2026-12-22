import { createApp } from "./app";

async function bootstrap(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("Configura DATABASE_URL antes de arrancar la API.");

  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error("PORT debe ser un puerto válido.");
  }

  const app = await createApp(databaseUrl);
  app.enableShutdownHooks();

  try {
    await app.listen(port, process.env.HOST ?? "0.0.0.0");
  } catch (error) {
    await app.close();
    throw error;
  }
}

void bootstrap().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
