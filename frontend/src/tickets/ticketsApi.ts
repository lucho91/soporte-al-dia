import {
  ticketPageSchema,
  ticketSchema,
} from '@soporte-al-dia/contracts';
import type {
  AdvanceTicket,
  CreateTicket,
  ListTicketsQuery,
} from '@soporte-al-dia/contracts';

export function ticketQueryParams(query: ListTicketsQuery) {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  if (query.status) params.set('status', query.status);
  if (query.channel) params.set('channel', query.channel);
  if (query.page > 1) params.set('page', String(query.page));
  return params;
}

async function readJson(url: string, options?: RequestInit): Promise<unknown> {
  const response = await fetch(url, options);
  const body: unknown = await response.json().catch(() => null);
  if (response.ok) return body;

  if (response.status < 500 && body && typeof body === 'object'
    && 'message' in body && typeof body.message === 'string') {
    throw new Error(body.message);
  }

  throw new Error('Inténtalo de nuevo en un momento.');
}

export function listTickets(url: string) {
  return readJson(url, { cache: 'no-store' }).then((body) => ticketPageSchema.parse(body));
}

export async function createTicket(ticket: CreateTicket) {
  const body = await readJson('/api/tickets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(ticket),
  });
  return ticketSchema.parse(body);
}

export async function advanceTicket(id: string, transition: AdvanceTicket) {
  const body = await readJson(`/api/tickets/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(transition),
  });
  return ticketSchema.parse(body);
}
