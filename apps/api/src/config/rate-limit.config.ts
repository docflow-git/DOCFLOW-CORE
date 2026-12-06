import { registerAs } from "@nestjs/config";
import { z } from "zod";

/** Treat `KEY=` (empty) in a .env file the same as "not set". */
const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const optional = <T extends z.ZodType>(schema: T) => z.preprocess(blankToUndefined, schema);
const perMinute = (fallback: number) => optional(z.coerce.number().int().positive().default(fallback));

const schema = z
  .object({
    RATE_LIMIT_ENABLED: optional(z.enum(["true", "false"]).default("true")),
    RATE_LIMIT_STORE: optional(z.enum(["memory", "redis"]).default("memory")),
    REDIS_URL: optional(z.string().min(1).optional()),
    TRUST_PROXY: optional(z.union([z.enum(["true", "false"]), z.coerce.number().int().positive()]).default("false")),
    RL_READ_PER_MIN: perMinute(300),
    RL_WRITE_PER_MIN: perMinute(60),
    RL_ORG_CREATE_PER_HOUR: perMinute(5),
    RL_BILLING_PER_MIN: perMinute(10),
    RL_INTERNAL_PER_MIN: perMinute(1000),
    RL_INVITE_PER_MIN: perMinute(60),
    RL_ADMIN_PER_MIN: perMinute(120),
    RL_ANON_PER_MIN: perMinute(30),
  })
  .superRefine((env, ctx) => {
    if (env.RATE_LIMIT_STORE === "redis" && !env.REDIS_URL) {
      ctx.addIssue({ code: "custom", path: ["REDIS_URL"], message: "required when RATE_LIMIT_STORE=redis" });
    }
  });

export type RateLimitConfig = ReturnType<typeof buildRateLimitConfig>;

export function buildRateLimitConfig(source: NodeJS.ProcessEnv = process.env) {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid rate limit configuration: ${problems}`);
  }
  const env = parsed.data;
  const trustProxy = env.TRUST_PROXY === "true" ? true : env.TRUST_PROXY === "false" ? false : env.TRUST_PROXY;
  return {
    enabled: env.RATE_LIMIT_ENABLED === "true",
    store: env.RATE_LIMIT_STORE,
    redisUrl: env.REDIS_URL,
    trustProxy: trustProxy as boolean | number,
    limits: {
      readPerMin: env.RL_READ_PER_MIN,
      writePerMin: env.RL_WRITE_PER_MIN,
      orgCreatePerHour: env.RL_ORG_CREATE_PER_HOUR,
      billingPerMin: env.RL_BILLING_PER_MIN,
      internalPerMin: env.RL_INTERNAL_PER_MIN,
      invitePerMin: env.RL_INVITE_PER_MIN,
      adminPerMin: env.RL_ADMIN_PER_MIN,
      anonPerMin: env.RL_ANON_PER_MIN,
    },
  };
}

export default registerAs("rateLimit", () => buildRateLimitConfig());
