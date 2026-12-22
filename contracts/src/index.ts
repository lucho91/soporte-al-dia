import { z } from 'zod';

export const ticketStatuses = ['open', 'in_progress', 'resolved'] as const;
export const ticketChannels = ['whatsapp', 'email', 'web_chat'] as const;
export const ticketPriorities = ['low', 'medium', 'high'] as const;

const statusSchema = z.enum(ticketStatuses, 'Selecciona un estado válido.');
const channelSchema = z.enum(ticketChannels, 'Selecciona un canal válido.');
const prioritySchema = z.enum(ticketPriorities, 'Selecciona una prioridad válida.');

export type TicketStatus = z.infer<typeof statusSchema>;
export type TicketChannel = z.infer<typeof channelSchema>;
export type TicketPriority = z.infer<typeof prioritySchema>;

export const nextStatus: Readonly<Record<TicketStatus, TicketStatus | null>> = {
  open: 'in_progress',
  in_progress: 'resolved',
  resolved: null,
};

export const pageSize = 10;

export const createTicketSchema = z.object({
  title: z.string('Escribe un título.').trim()
    .min(3, 'El título debe tener al menos 3 caracteres.')
    .max(120, 'El título no puede superar los 120 caracteres.')
    .refine((value) => !value.includes('\0'), 'El título contiene un carácter no válido.'),
  channel: channelSchema,
  priority: prioritySchema,
  reference: z.string('Escribe una referencia válida.').trim()
    .max(240, 'La referencia no puede superar los 240 caracteres.')
    .refine((value) => !value.includes('\0'), 'La referencia contiene un carácter no válido.')
    .optional(),
});

const pageNumberSchema = z.number().int().min(1).max(Math.floor(Number.MAX_SAFE_INTEGER / pageSize));

export const listTicketsQuerySchema = z.object({
  q: z.string().trim().max(120, 'La búsqueda no puede superar los 120 caracteres.')
    .refine((value) => !value.includes('\0'), 'La búsqueda contiene un carácter no válido.')
    .optional(),
  status: statusSchema.optional(),
  channel: channelSchema.optional(),
  page: z.preprocess(
    (value) => typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value,
    pageNumberSchema.default(1),
  ),
});

export const advanceTicketSchema = z.object({
  expectedStatus: statusSchema,
  status: statusSchema,
});

export const ticketSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  channel: channelSchema,
  priority: prioritySchema,
  reference: z.string().nullable(),
  status: statusSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const ticketPageSchema = z.object({
  items: z.array(ticketSchema),
  total: z.number().int().min(0),
  page: pageNumberSchema,
  pageSize: z.literal(pageSize),
});

export type CreateTicket = z.infer<typeof createTicketSchema>;
export type ListTicketsQuery = z.infer<typeof listTicketsQuerySchema>;
export type AdvanceTicket = z.infer<typeof advanceTicketSchema>;
export type Ticket = z.infer<typeof ticketSchema>;
export type TicketPage = z.infer<typeof ticketPageSchema>;
