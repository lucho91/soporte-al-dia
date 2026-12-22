import { Inject, Injectable } from "@nestjs/common";
import { nextStatus, type AdvanceTicket, type CreateTicket, type ListTicketsQuery, type Ticket } from "@soporte-al-dia/contracts";
import { TicketsRepository } from "./tickets.repository";

type TicketStorage = Pick<TicketsRepository, "create" | "list" | "advance" | "exists">;
type AdvanceResult =
  | { outcome: "updated"; ticket: Ticket }
  | { outcome: "invalid_transition" }
  | { outcome: "conflict" }
  | { outcome: "not_found" };

@Injectable()
export class TicketsService {
  constructor(@Inject(TicketsRepository) private readonly repository: TicketStorage) {}

  create(input: CreateTicket) {
    return this.repository.create(input);
  }

  list(query: ListTicketsQuery) {
    return this.repository.list(query);
  }

  async advance(id: string, input: AdvanceTicket): Promise<AdvanceResult> {
    if (nextStatus[input.expectedStatus] !== input.status) {
      return { outcome: "invalid_transition" };
    }

    const ticket = await this.repository.advance(id, input);
    if (ticket) return { outcome: "updated", ticket };

    return (await this.repository.exists(id)) ? { outcome: "conflict" } : { outcome: "not_found" };
  }
}
