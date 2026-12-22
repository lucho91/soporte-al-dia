import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ticket } from "@soporte-al-dia/contracts";
import { TicketsService } from "../src/tickets/tickets.service";

const ticket: Ticket = {
  id: "18920773-7c91-4544-9ae9-ca30138907c2",
  title: "Consulta sobre factura de prueba",
  channel: "email",
  priority: "medium",
  reference: null,
  status: "in_progress",
  createdAt: "2026-12-22T14:00:00.000Z",
  updatedAt: "2026-12-22T14:01:00.000Z",
};

type Storage = ConstructorParameters<typeof TicketsService>[0];
const unused = () => assert.fail("El caso no debería invocar este método de almacenamiento.");

test("rechaza un salto de estado y cualquier avance desde resuelto", async () => {
  const service = new TicketsService({ create: unused, list: unused, advance: unused, exists: unused });

  assert.deepEqual(await service.advance(ticket.id, { expectedStatus: "open", status: "resolved" }), {
    outcome: "invalid_transition",
  });
  assert.deepEqual(await service.advance(ticket.id, { expectedStatus: "resolved", status: "open" }), {
    outcome: "invalid_transition",
  });
});

test("envía el estado esperado al almacenamiento y devuelve el ticket actualizado", async () => {
  const input = { expectedStatus: "open", status: "in_progress" } as const;
  const advance: Storage["advance"] = async (id, request) => {
    assert.equal(id, ticket.id);
    assert.deepEqual(request, input);
    return ticket;
  };

  const service = new TicketsService({ create: unused, list: unused, advance, exists: unused });
  assert.deepEqual(await service.advance(ticket.id, input), { outcome: "updated", ticket });
});
