import { registerAs } from "@nestjs/config";

export default registerAs("database", () => ({
  url: process.env.DATABASE_URL as string,
  ssl: process.env.DB_SSL === "true",
  poolMax: Number(process.env.DB_POOL_MAX ?? 10),
  logging: process.env.DB_LOGGING === "true",
}));
