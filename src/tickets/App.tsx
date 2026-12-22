import { TicketFilters } from './TicketFilters';
import { TicketForm } from './TicketForm';
import { TicketList } from './TicketList';
import { useTicketLocation } from './useTicketLocation';
import { useTickets } from './useTickets';

export function App() {
  const location = useTicketLocation();
  const tickets = useTickets(location.query);

  function onCreated() {
    location.clearFilters();
    tickets.reload();
  }

  return (
    <>
      <header className="masthead">
        <div className="masthead-inner">
          <span className="brand-icon" aria-hidden="true"><span /></span>
          <span className="brand-name">Soporte al Día</span>
        </div>
      </header>

      <main className="workspace">
        <div className="workspace-title">
          <h1>Bandeja de tickets</h1>
          <p>Recibe y resuelve solicitudes de WhatsApp, correo y chat web.</p>
        </div>

        <div className="ticket-layout">
          <TicketForm onCreated={onCreated} />

          <section className="panel inbox-panel" aria-labelledby="inbox-title">
            <div className="panel-header inbox-header">
              <h2 id="inbox-title">Tickets</h2>
              {tickets.page && (
                <p className="result-count" aria-live="polite">
                  {tickets.page.total} {tickets.page.total === 1 ? 'resultado' : 'resultados'}
                </p>
              )}
            </div>
            <TicketFilters searchText={location.searchText} query={location.query}
              onSearchChange={location.changeSearch} onSearchSubmit={location.commitSearch} onFilterChange={location.changeFilters} />
            <TicketList page={tickets.page} pageNumber={location.query.page} loading={tickets.loading}
              failed={tickets.failed} pending={tickets.pending} mutationError={tickets.mutationError}
              activeFilters={Boolean(location.query.q || location.query.status || location.query.channel)}
              onAdvance={tickets.advance} onRetry={tickets.reload} onPageChange={location.changePage}
              onClearFilters={location.clearFilters} />
          </section>
        </div>
      </main>
    </>
  );
}
