import "reflect-metadata";
import {
  Controller,
  Get,
  Module,
  ServiceUnavailableException,
  type DynamicModule,
  type LoggerService,
} from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { DATABASE_URL, Database } from "./database/database";
import { TicketsController } from "./tickets/tickets.controller";
import { TicketsRepository } from "./tickets/tickets.repository";
import { TicketsService } from "./tickets/tickets.service";

@Controller("health")
class HealthController {
  constructor(private readonly database: Database) {}

  @Get()
  async check() {
    try {
      await this.database.pool.query("SELECT 1");
      return { status: "ok" };
    } catch {
      throw new ServiceUnavailableException("No se pudo conectar a la base de datos.");
    }
  }
}

@Module({
  controllers: [HealthController, TicketsController],
  providers: [Database, TicketsRepository, TicketsService],
})
class AppModule {
  static withDatabase(databaseUrl: string): DynamicModule {
    return {
      module: AppModule,
      providers: [{ provide: DATABASE_URL, useValue: databaseUrl }],
    };
  }
}

export async function createApp(databaseUrl: string, logger?: LoggerService | false) {
  const app = await NestFactory.create(AppModule.withDatabase(databaseUrl), { logger, abortOnError: false });
  app.setGlobalPrefix("api");

  try {
    await app.init();
    return app;
  } catch (error) {
    // If initialization fails, Nest may skip shutdown hooks. Terminate the pool here.
    await app.get(Database).pool.end();
    throw error;
  }
}
