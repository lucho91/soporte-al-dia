import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  createTicketSchema,
  ticketChannels,
  ticketPriorities,
} from '@soporte-al-dia/contracts';
import type { CreateTicket } from '@soporte-al-dia/contracts';
import { createTicket } from './ticketsApi';
import { channelLabels, priorityLabels } from './ticketPresentation';

type TicketField = keyof CreateTicket;
type FieldErrors = Partial<Record<TicketField, string>>;

export function TicketForm({ onCreated }: { onCreated: () => void }) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; failed: boolean } | null>(null);

  function fieldProps(field: TicketField) {
    return {
      name: field,
      id: `ticket-${field}`,
      'aria-invalid': errors[field] ? true : undefined,
      'aria-describedby': errors[field] ? `error-${field}` : undefined,
    };
  }

  function errorFor(field: TicketField) {
    return errors[field] && <p className="field-error" id={`error-${field}`} role="alert">{errors[field]}</p>;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creating) return;

    const form = event.currentTarget;
    const fields = new FormData(form);
    const validation = createTicketSchema.safeParse({
      title: fields.get('title'),
      channel: fields.get('channel'),
      priority: fields.get('priority'),
      reference: fields.get('reference') || undefined,
    });

    setFeedback(null);
    if (!validation.success) {
      const invalidFields: FieldErrors = {};
      for (const issue of validation.error.issues) {
        const field = issue.path[0] as TicketField;
        invalidFields[field] ??= issue.message;
      }
      setErrors(invalidFields);
      const firstInput = form.elements.namedItem(Object.keys(invalidFields)[0]);
      if (firstInput instanceof HTMLElement) firstInput.focus();
      return;
    }

    setErrors({});
    setCreating(true);
    try {
      await createTicket(validation.data);
      form.reset();
      setFeedback({ text: 'Ticket creado.', failed: false });
      onCreated();
    } catch {
      setFeedback({ text: 'No pudimos crear el ticket. Inténtalo de nuevo.', failed: true });
    } finally {
      setCreating(false);
    }
  }

  return (
    <section className="panel create-panel" aria-labelledby="create-title">
      <div className="panel-header">
        <h2 id="create-title">Nuevo ticket</h2>
        <p>Registra una solicitud de soporte.</p>
      </div>

      <form className="create-form" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="ticket-title">Título</label>
          <input {...fieldProps('title')} type="text" placeholder="Ej. No llega el correo de acceso" required />
          {errorFor('title')}
        </div>

        <div className="create-options">
          <div className="field">
            <label htmlFor="ticket-channel">Canal de origen</label>
            <select {...fieldProps('channel')} defaultValue="whatsapp">
              {ticketChannels.map((channel) => <option key={channel} value={channel}>{channelLabels[channel]}</option>)}
            </select>
            {errorFor('channel')}
          </div>

          <div className="field">
            <label htmlFor="ticket-priority">Prioridad</label>
            <select {...fieldProps('priority')} defaultValue="medium">
              {ticketPriorities.map((priority) => <option key={priority} value={priority}>{priorityLabels[priority]}</option>)}
            </select>
            {errorFor('priority')}
          </div>
        </div>

        <div className="field">
          <label htmlFor="ticket-reference">Referencia del mensaje <span className="optional">(opcional)</span></label>
          <input {...fieldProps('reference')} type="text" placeholder="ID del mensaje, enlace o nota" />
          {errorFor('reference')}
        </div>

        <button className="primary-button" type="submit" aria-disabled={creating}>
          {creating ? 'Creando ticket…' : 'Crear ticket'}
        </button>

        {feedback && (
          <p className={feedback.failed ? 'notice notice-error' : 'notice notice-success'}
            role={feedback.failed ? 'alert' : 'status'}>
            {feedback.text}
          </p>
        )}
      </form>
    </section>
  );
}
