import { useEffect, useRef, useState } from 'react';
import { listTicketsQuerySchema } from '@soporte-al-dia/contracts';
import type { ListTicketsQuery } from '@soporte-al-dia/contracts';
import { ticketQueryParams } from './ticketsApi';

function readQuery(): ListTicketsQuery {
  const params = new URLSearchParams(window.location.search);
  const fields = listTicketsQuerySchema.shape;
  const q = fields.q.safeParse(params.get('q') ?? undefined);
  const status = fields.status.safeParse(params.get('status') ?? undefined);
  const channel = fields.channel.safeParse(params.get('channel') ?? undefined);
  const page = fields.page.safeParse(params.get('page') ?? undefined);
  return {
    q: q.data,
    status: status.data,
    channel: channel.data,
    page: page.data ?? 1,
  };
}

export function useTicketLocation() {
  const [query, setQuery] = useState(readQuery);
  const [searchText, setSearchText] = useState(query.q ?? '');
  const searchTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    function restoreFromUrl() {
      window.clearTimeout(searchTimer.current);
      const restored = readQuery();
      setQuery(restored);
      setSearchText(restored.q ?? '');
    }

    window.addEventListener('popstate', restoreFromUrl);
    return () => {
      window.clearTimeout(searchTimer.current);
      window.removeEventListener('popstate', restoreFromUrl);
    };
  }, []);

  function navigate(next: ListTicketsQuery) {
    window.clearTimeout(searchTimer.current);
    const params = ticketQueryParams(next).toString();
    const search = params ? `?${params}` : '';
    if (search === window.location.search) return;
    window.history.pushState(null, '', `${window.location.pathname}${search}${window.location.hash}`);
    setQuery(next);
  }

  function commitSearch(value = searchText) {
    const current = readQuery();
    const q = value.trim() || undefined;
    window.clearTimeout(searchTimer.current);
    if (q === current.q) return;
    navigate({ ...current, q, page: 1 });
  }

  function changeSearch(value: string) {
    setSearchText(value);
    window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(() => commitSearch(value), 300);
  }

  function changeFilters(filters: Partial<Pick<ListTicketsQuery, 'status' | 'channel'>>) {
    navigate({ ...readQuery(), ...filters, q: searchText.trim(), page: 1 });
  }

  function changePage(page: number) {
    const current = readQuery();
    const q = searchText.trim();
    navigate({ ...current, q, page: q === (current.q ?? '') ? page : 1 });
  }

  function clearFilters() {
    setSearchText('');
    navigate({ page: 1 });
  }

  return { query, searchText, changeSearch, commitSearch, changeFilters, changePage, clearFilters };
}
