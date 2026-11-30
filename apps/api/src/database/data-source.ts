import "reflect-metadata";
import { config } from "dotenv";
import { DataSource } from "typeorm";

// CLI entry (migrations, seeds). Same env files as the app: .env.<NODE_ENV>, then .env
// dotenv never overrides a variable that is already set, so CI / real environment values win.
config({ path: ".env.local" });
config({ path: ".env" });

const url = process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
if (!url) throw new Error("MIGRATION_DATABASE_URL (or DATABASE_URL) is not set");

// Migrations run as the table owner (docflow_owner); the API itself connects as docflow_app.
export default new DataSource({
  type: "postgres",
  url,
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : false,
  entities: [__dirname + "/../modules/**/*.entity.{ts,js}"],
  migrations: [__dirname + "/migrations/*.{ts,js}"],
  synchronize: false,
});
