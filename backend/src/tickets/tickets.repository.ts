import { Injectable } from "@nestjs/common";
import {
  pageSize,
  type AdvanceTicket,
  type CreateTicket,
  type ListTicketsQuery,
  type Ticket,
  type TicketPage,
} from "@soporte-al-dia/contracts";
import { Database } from "../database/database";

type TicketRow = Omit<Ticket, "createdAt" | "updatedAt"> & {
  createdAt: Date;
  updatedAt: Date;
};

const ticketColumns = `
  id, title, channel, priority, reference, status,
  created_at AS "createdAt", updated_at AS "updatedAt"
`;

const filters = `
  WHERE ($1::text IS NULL OR strpos(
    lower(title COLLATE pg_catalog.pg_c_utf8),
    lower($1 COLLATE pg_catalog.pg_c_utf8)
  ) > 0)
    AND ($2::text IS NULL OR status = $2)
    AND ($3::text IS NULL OR channel = $3)
`;

function toTicket(row: TicketRow): Ticket {
  return { ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() };
}

@Injectable()
export class TicketsRepository {
  constructor(private readonly database: Database) {}

  async create(input: CreateTicket): Promise<Ticket> {
    const { rows } = await this.database.pool.query<TicketRow>(`
      INSERT INTO tickets (title, channel, priority, reference)
      VALUES ($1, $2, $3, $4)
      RETURNING ${ticketColumns}
    `, [input.title, input.channel, input.priority, input.reference || null]);

    return toTicket(rows[0]);
  }

  async list(query: ListTicketsQuery): Promise<TicketPage> {
    const client = await this.database.pool.connect();
    const params = [query.q || null, query.status ?? null, query.channel ?? null];

    try {
      // Count and page use the same snapshot, even while tickets are being created.
      await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
      const count = await client.query<{ total: string }>(`SELECT count(*) AS total FROM tickets ${filters}`, params);
      const tickets = await client.query<TicketRow>(`
        SELECT ${ticketColumns}
        FROM tickets
        ${filters}
        ORDER BY created_at DESC, id DESC
        LIMIT $4::bigint OFFSET (($5::bigint - 1) * $4::bigint)
      `, [...params, pageSize, query.page]);
      await client.query("COMMIT");

      return {
        items: tickets.rows.map(toTicket),
        total: Number(count.rows[0].total),
        page: query.page,
        pageSize,
      };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async advance(id: string, input: AdvanceTicket): Promise<Ticket | null> {
    const { rows } = await this.database.pool.query<TicketRow>(`
      UPDATE tickets
      SET status = $3, updated_at = clock_timestamp()
      WHERE id = $1 AND status = $2
      RETURNING ${ticketColumns}
    `, [id, input.expectedStatus, input.status]);

    return rows[0] ? toTicket(rows[0]) : null;
  }

  async exists(id: string): Promise<boolean> {
    const { rows } = await this.database.pool.query<{ found: boolean }>(
      "SELECT EXISTS (SELECT 1 FROM tickets WHERE id = $1) AS found",
      [id],
    );
    return rows[0].found;
  }
}
