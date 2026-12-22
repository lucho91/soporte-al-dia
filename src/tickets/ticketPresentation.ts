import type { TicketChannel, TicketPriority, TicketStatus } from '@soporte-al-dia/contracts';

export const channelLabels: Record<TicketChannel, string> = {
  whatsapp: 'WhatsApp',
  email: 'Correo electrónico',
  web_chat: 'Chat web',
};

export const priorityLabels: Record<TicketPriority, string> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
};

export const statusLabels: Record<TicketStatus, string> = {
  open: 'Abierto',
  in_progress: 'En progreso',
  resolved: 'Resuelto',
};

export const advanceLabels: Record<TicketStatus, string> = {
  open: 'Pasar a En progreso',
  in_progress: 'Marcar como resuelto',
  resolved: 'Ticket resuelto',
};

const ticketDate = new Intl.DateTimeFormat('es-CO', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});

export function formatTicketDate(value: string) {
  return ticketDate.format(new Date(value));
}
