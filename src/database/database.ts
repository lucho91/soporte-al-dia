import { Inject, Injectable, Logger, type OnApplicationShutdown, type OnModuleInit } from "@nestjs/common";
import { Pool } from "pg";
import { migrate } from "./migrate";

export const DATABASE_URL = Symbol("DATABASE_URL");

@Injectable()
export class Database implements OnModuleInit, OnApplicationShutdown {
  readonly pool: Pool;
  private readonly logger = new Logger(Database.name);

  constructor(@Inject(DATABASE_URL) connectionString: string) {
    this.pool = new Pool({ connectionString, connectionTimeoutMillis: 5_000 });
    this.pool.on("error", (error) => this.logger.error("Conexión inactiva de PostgreSQL", error));
  }

  async onModuleInit(): Promise<void> {
    await migrate(this.pool);
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}
