import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { createTicketSchema, ticketPageSchema, ticketSchema, type CreateTicket } from "@soporte-al-dia/contracts";
import { Pool } from "pg";
import { createApp } from "../src/app";

const connection = process.env.TEST_DATABASE_URL;
if (!connection) throw new Error("Configura TEST_DATABASE_URL para ejecutar la integración HTTP.");

const admin = new Pool({ connectionString: connection, connectionTimeoutMillis: 5_000 });
const schema = `test_${randomUUID().replaceAll("-", "")}`;
const testUrl = new URL(connection);
testUrl.searchParams.set("options", `-c search_path=${schema}`);

let app: Awaited<ReturnType<typeof createApp>> | undefined;
let baseUrl: string;
let schemaCreated = false;

async function startApp(): Promise<void> {
  app = await createApp(testUrl.href, false);
  await app.listen(0, "127.0.0.1");
  baseUrl = `${await app.getUrl()}/api`;
}

function get(path: string) {
  return fetch(`${baseUrl}${path}`, { signal: AbortSignal.timeout(5_000) });
}

function write(method: "POST" | "PATCH", path: string, body: unknown) {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5_000),
  });
}

async function create(input: CreateTicket) {
  const response = await write("POST", "/tickets", input);
  const body: unknown = await response.json();
  assert.equal(response.status, 201, JSON.stringify(body));
  return ticketSchema.parse(body);
}

async function list(query: Record<string, string>) {
  const response = await get(`/tickets?${new URLSearchParams(query)}`);
  const body: unknown = await response.json();
  assert.equal(response.status, 200, JSON.stringify(body));
  return ticketPageSchema.parse(body);
}

before(async () => {
  await admin.query(`CREATE SCHEMA ${schema}`);
  schemaCreated = true;
  await startApp();
});

after(async () => {
  try {
    await app?.close();
  } finally {
    try {
      if (schemaCreated) await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    } finally {
      await admin.end();
    }
  }
});

test("la API usa el mismo mensaje del esquema ante un título corto", async () => {
  const input = { title: " AB ", channel: "email", priority: "low" };
  const invalid = createTicketSchema.safeParse(input);
  assert.equal(invalid.success, false);

  const response = await write("POST", "/tickets", input);
  assert.equal(response.status, 400);
  const message = invalid.error.issues[0].message;
  assert.equal(message, "El título debe tener al menos 3 caracteres.");
  assert.deepEqual(await response.json(), { message, errors: { title: message } });
});

test("guarda, busca de forma literal y pagina con un total consistente", async () => {
  const ids: string[] = [];
  for (let index = 1; index <= 11; index += 1) {
    const ticket = await create({
      title: ` Caso % del catálogo ${index} `,
      channel: "web_chat",
      priority: "medium",
      reference: "   ",
    });
    assert.equal(ticket.title, `Caso % del catálogo ${index}`);
    assert.equal(ticket.reference, null);
    assert.equal(ticket.status, "open");
    ids.unshift(ticket.id);
  }

  await create({ title: "Caso X del catálogo", channel: "web_chat", priority: "medium" });
  await create({ title: "Caso % del catálogo por correo", channel: "email", priority: "medium" });

  const filters = { q: "CASO % DEL CATÁLOGO", channel: "web_chat", status: "open" };
  const first = await list(filters);
  const second = await list({ ...filters, page: "2" });
  const third = await list({ ...filters, page: "3" });

  assert.equal(first.total, 11);
  assert.deepEqual(first.items.map(({ id }) => id), ids.slice(0, 10));
  assert.deepEqual(second.items.map(({ id }) => id), ids.slice(10));
  assert.equal(second.total, 11);
  assert.deepEqual(third.items, []);
  assert.equal(third.total, 11);
});

test("dos actualizaciones concurrentes solo permiten que una avance", async () => {
  const ticket = await create({ title: "Acceso a la cuenta de muestra", channel: "whatsapp", priority: "high" });
  const path = `/tickets/${ticket.id}/status`;
  const input = { expectedStatus: "open", status: "in_progress" };

  const skipped = await write("PATCH", path, { expectedStatus: "open", status: "resolved" });
  assert.equal(skipped.status, 422);
  await skipped.json();

  const responses = await Promise.all([write("PATCH", path, input), write("PATCH", path, input)]);
  assert.deepEqual(responses.map(({ status }) => status).sort(), [200, 409]);
  for (const response of responses) {
    const body: unknown = await response.json();
    if (response.ok) assert.equal(ticketSchema.parse(body).status, "in_progress");
  }

  const resolved = await write("PATCH", path, { expectedStatus: "in_progress", status: "resolved" });
  assert.equal(resolved.status, 200);
  assert.equal(ticketSchema.parse(await resolved.json()).status, "resolved");

  const absent = await write("PATCH", `/tickets/${randomUUID()}/status`, input);
  assert.equal(absent.status, 404);
  await absent.json();
});

test("el ticket sigue guardado después de reiniciar la API", async () => {
  const ticket = await create({
    title: "Revisión de cobro de prueba",
    channel: "email",
    priority: "low",
    reference: "  CORREO-027  ",
  });

  await app?.close();
  app = undefined;
  await startApp();
  const health = await get("/health");

  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: "ok" });
  const saved = await list({ q: ticket.title });
  assert.deepEqual(saved.items, [{ ...ticket, reference: "CORREO-027" }]);
});
