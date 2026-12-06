import { registerAs } from "@nestjs/config";

export default registerAs("redis", () => ({

  url: process.env.REDIS_URL ?? "redis://localhost:6381",
  keyPrefix: process.env.REDIS_KEY_PREFIX ?? "core:",
}));
