import {
  ticketChannels,
  ticketStatuses,
} from '@soporte-al-dia/contracts';
import type {
  ListTicketsQuery,
} from '@soporte-al-dia/contracts';
import { channelLabels, statusLabels } from './ticketPresentation';

type TicketFiltersProps = {
  searchText: string;
  query: ListTicketsQuery;
  onSearchChange: (value: string) => void;
  onSearchSubmit: () => void;
  onFilterChange: (filters: Partial<Pick<ListTicketsQuery, 'status' | 'channel'>>) => void;
};

export function TicketFilters({
  searchText, query, onSearchChange, onSearchSubmit, onFilterChange,
}: TicketFiltersProps) {
  return (
    <form className="filters" role="search" onSubmit={(event) => {
      event.preventDefault();
      onSearchSubmit();
    }}>
      <div className="field search-field">
        <label htmlFor="search">Buscar por título</label>
        <div className="search-input">
          <input id="search" type="search" placeholder="Buscar tickets…" value={searchText}
            onChange={(event) => onSearchChange(event.target.value)} maxLength={120} />
        </div>
      </div>

      <div className="field">
        <label htmlFor="status">Filtrar por estado</label>
        <select id="status" value={query.status ?? ''} onChange={(event) => {
          const status = ticketStatuses.find((value) => value === event.target.value);
          onFilterChange({ status });
        }}>
          <option value="">Todos los estados</option>
          {ticketStatuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
        </select>
      </div>

      <div className="field">
        <label htmlFor="channel">Filtrar por canal</label>
        <select id="channel" value={query.channel ?? ''} onChange={(event) => {
          const channel = ticketChannels.find((value) => value === event.target.value);
          onFilterChange({ channel });
        }}>
          <option value="">Todos los canales</option>
          {ticketChannels.map((channel) => <option key={channel} value={channel}>{channelLabels[channel]}</option>)}
        </select>
      </div>
    </form>
  );
}
