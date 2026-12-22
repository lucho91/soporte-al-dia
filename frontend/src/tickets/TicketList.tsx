import type { Ticket, TicketPage, TicketStatus } from '@soporte-al-dia/contracts';
import { advanceLabels, channelLabels, formatTicketDate, priorityLabels, statusLabels } from './ticketPresentation';

type TicketListProps = {
  page: TicketPage | null;
  pageNumber: number;
  loading: boolean;
  failed: boolean;
  pending: ReadonlyMap<string, TicketStatus>;
  mutationError: string;
  activeFilters: boolean;
  onAdvance: (ticket: Ticket) => void;
  onRetry: () => void;
  onPageChange: (page: number) => void;
  onClearFilters: () => void;
};

function TicketRow({ ticket, pendingStatus, onAdvance }: {
  ticket: Ticket;
  pendingStatus: TicketStatus | undefined;
  onAdvance: (ticket: Ticket) => void;
}) {
  const status = pendingStatus ?? ticket.status;
  const disabled = pendingStatus !== undefined || ticket.status === 'resolved';

  return (
    <li className="ticket-row">
      <div className="ticket-content">
        <p className="ticket-title">{ticket.title}</p>
        <p className="ticket-meta">
          <span>{channelLabels[ticket.channel]}</span>
          <time dateTime={ticket.createdAt}>{formatTicketDate(ticket.createdAt)}</time>
        </p>
        {ticket.reference && <p className="ticket-reference">Ref. {ticket.reference}</p>}
      </div>
      <div className="ticket-tags">
        <span className={`badge badge-${status}`} aria-live="polite">{statusLabels[status]}</span>
        <span className={`priority priority-${ticket.priority}`}>Prioridad {priorityLabels[ticket.priority].toLowerCase()}</span>
      </div>
      <button type="button" className="secondary-button advance-button" aria-disabled={disabled}
        tabIndex={ticket.status === 'resolved' ? -1 : undefined}
        onClick={() => { if (!disabled) onAdvance(ticket); }}>
        {pendingStatus ? 'Guardando…' : advanceLabels[ticket.status]}
      </button>
    </li>
  );
}

export function TicketList({
  page, pageNumber, loading, failed, pending, mutationError, activeFilters, onAdvance, onRetry, onPageChange, onClearFilters,
}: TicketListProps) {
  const totalPages = page ? Math.max(1, Math.ceil(page.total / page.pageSize)) : null;
  const previousDisabled = pageNumber === 1;
  const nextDisabled = totalPages === null || pageNumber >= totalPages;

  return (
    <>
      {mutationError && <p className="notice notice-error mutation-notice" role="alert">{mutationError}</p>}
      {loading && <p className="list-feedback" role="status">Cargando tickets…</p>}
      {failed && (
        <div className="list-feedback">
          <p role="alert">No pudimos cargar los tickets.</p>
          <button type="button" className="secondary-button" onClick={onRetry}>Reintentar</button>
        </div>
      )}
      {!loading && page?.items.length === 0 && (
        <div className="list-feedback empty-state">
          <p role="status">No se encontraron tickets.</p>
          {activeFilters && (
            <button type="button" className="secondary-button" onClick={onClearFilters}>Limpiar filtros</button>
          )}
        </div>
      )}
      {page && page.items.length > 0 && (
        <ul className="ticket-list" aria-label="Tickets" role="list">
          {page.items.map((ticket) => (
            <TicketRow key={ticket.id} ticket={ticket} pendingStatus={pending.get(ticket.id)} onAdvance={onAdvance} />
          ))}
        </ul>
      )}
      <nav className="pagination" aria-label="Paginación de tickets">
        <span aria-live="polite">
          Página {pageNumber}{totalPages !== null && pageNumber <= totalPages && ` de ${totalPages}`}
        </span>
        <div>
          <button type="button" className="secondary-button" aria-disabled={previousDisabled}
            onClick={() => { if (!previousDisabled) onPageChange(pageNumber - 1); }}>
            Página anterior
          </button>
          <button type="button" className="secondary-button" aria-disabled={nextDisabled}
            onClick={() => { if (!nextDisabled) onPageChange(pageNumber + 1); }}>
            Página siguiente
          </button>
        </div>
      </nav>
    </>
  );
}
