import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UnprocessableEntityException,
} from "@nestjs/common";
import { advanceTicketSchema, createTicketSchema, listTicketsQuerySchema } from "@soporte-al-dia/contracts";
import { z } from "zod";
import { TicketsService } from "./tickets.service";

const ticketParams = z.object({
  id: z.uuid("El identificador del ticket debe ser un UUID."),
});

function parseRequest<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (parsed.success) return parsed.data;

  const errors = new Map<string, string>();
  for (const issue of parsed.error.issues) {
    const field = issue.path.map(String).join(".") || "request";
    if (!errors.has(field)) errors.set(field, issue.message);
  }

  throw new BadRequestException({
    message: parsed.error.issues[0]?.message ?? "Revisa los datos enviados.",
    errors: Object.fromEntries(errors),
  });
}

@Controller("tickets")
export class TicketsController {
  constructor(private readonly tickets: TicketsService) {}

  @Get()
  list(@Query() query: unknown) {
    return this.tickets.list(parseRequest(listTicketsQuerySchema, query));
  }

  @Post()
  create(@Body() body: unknown) {
    return this.tickets.create(parseRequest(createTicketSchema, body));
  }

  @Patch(":id/status")
  async advance(@Param() params: unknown, @Body() body: unknown) {
    const { id } = parseRequest(ticketParams, params);
    const result = await this.tickets.advance(id, parseRequest(advanceTicketSchema, body));

    switch (result.outcome) {
      case "updated":
        return result.ticket;
      case "invalid_transition":
        throw new UnprocessableEntityException("El ticket solo puede avanzar al estado siguiente.");
      case "conflict":
        throw new ConflictException("El estado cambió desde que abriste la lista.");
      case "not_found":
        throw new NotFoundException("El ticket no existe.");
    }
  }
}
