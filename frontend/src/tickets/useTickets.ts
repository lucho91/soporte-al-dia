import { useEffect, useState } from 'react';
import { nextStatus } from '@soporte-al-dia/contracts';
import type { ListTicketsQuery, Ticket, TicketPage, TicketStatus } from '@soporte-al-dia/contracts';
import { advanceTicket, listTickets, ticketQueryParams } from './ticketsApi';

type Result = { url: string; revision: number; page: TicketPage | null };

export function useTickets(query: ListTicketsQuery) {
  const params = ticketQueryParams(query).toString();
  const url = params ? `/api/tickets?${params}` : '/api/tickets';
  const [result, setResult] = useState<Result | null>(null);
  const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState<ReadonlyMap<string, TicketStatus>>(new Map());
  const [mutationError, setMutationError] = useState('');

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const page = await listTickets(url);
        if (active) setResult({ url, revision, page });
      } catch {
        if (active) setResult({ url, revision, page: null });
      }
    }

    void load();

    // La consulta anterior puede terminar, pero su resultado ya no pertenece a esta vista.
    return () => { active = false; };
  }, [url, revision]);

  const current = result?.url === url ? result : null;
  const page = current?.page ?? null;
  const loading = current?.revision !== revision;
  const failed = !loading && page === null;

  function reload() {
    setRevision((value) => value + 1);
  }

  async function advance(ticket: Ticket) {
    const status = nextStatus[ticket.status];
    if (!status || pending.has(ticket.id)) return;

    setMutationError('');
    setPending((previous) => new Map(previous).set(ticket.id, status));

    try {
      const updated = await advanceTicket(ticket.id, { expectedStatus: ticket.status, status });
      setResult((previous) => {
        if (!previous?.page) return previous;
        const items = previous.page.items.map((item) => item.id === updated.id ? updated : item);
        return { ...previous, page: { ...previous.page, items } };
      });
      reload();
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Inténtalo de nuevo.';
      setMutationError(`No se pudo avanzar «${ticket.title}». Se restauró el estado anterior. ${detail}`);
    } finally {
      setPending((previous) => {
        const remaining = new Map(previous);
        remaining.delete(ticket.id);
        return remaining;
      });
    }
  }

  return { page, loading, failed, pending, mutationError, advance, reload };
}
