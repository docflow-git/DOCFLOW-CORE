import { Controller, Get, Inject, Res } from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import { InjectDataSource } from "@nestjs/typeorm";
import type { Response } from "express";
import type Redis from "ioredis";
import { DataSource } from "typeorm";
import { Public } from "../common/decorators/public.decorator";
import { SkipResponseTransform } from "../common/decorators/response-message.decorator";
import { REDIS_CLIENT } from "../redis/redis.constants";

type CheckResult = "up" | "down";
const CHECK_TIMEOUT_MS = 2000;

const withTimeout = <T>(p: Promise<T>): Promise<T> =>
  Promise.race([
    p,
    new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), CHECK_TIMEOUT_MS)),
  ]);

@Public()
@SkipThrottle()
@SkipResponseTransform()
@Controller("health")
export class HealthController {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  /** Liveness: the process is up. No dependencies checked. */
  @Get()
  live() {
    return { status: "ok" as const };
  }

  /** Readiness: dependencies are reachable. 503 if any is down, so the orchestrator stops routing traffic. */
  @Get("ready")
  async ready(@Res({ passthrough: true }) res: Response) {
    const [database, redis] = await Promise.all([
      this.check(() => this.ds.query("SELECT 1")),
      this.check(async () => {
        if ((await this.redis.ping()) !== "PONG") throw new Error("bad ping");
      }),
    ]);
    const healthy = database === "up" && redis === "up";
    res.status(healthy ? 200 : 503);
    return { status: healthy ? ("ok" as const) : ("error" as const), checks: { database, redis } };
  }

  private async check(fn: () => Promise<unknown>): Promise<CheckResult> {
    try {
      await withTimeout(fn());
      return "up";
    } catch {
      return "down";
    }
  }
}
