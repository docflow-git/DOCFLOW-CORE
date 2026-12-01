import { Inject, Injectable, Logger, OnApplicationShutdown } from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import { Queue } from "bullmq";
import Redis from "ioredis";
import redisConfig from "../../config/redis.config";

export const STRIPE_QUEUE = "stripe-events";
export const RETRY_JOB = "retry-event";
export const RECONCILE_JOB = "reconcile";

/** A failed event is tried again up to this many times, waiting 30 s, 60 s, 2 min, 4 min between tries. */
export const RETRY_ATTEMPTS = 5;
export const RETRY_BACKOFF_MS = 30_000;

/** Queue on Redis for work that must survive a restart: retrying failed Stripe events and the daily reconciliation. */
@Injectable()
export class StripeQueueService implements OnApplicationShutdown {
  private readonly log = new Logger("StripeQueue");
  private readonly connections: Redis[] = [];
  readonly prefix: string;
  private readonly queue: Queue;

  constructor(@Inject(redisConfig.KEY) private readonly cfg: ConfigType<typeof redisConfig>) {
    this.prefix = `${cfg.keyPrefix.replace(/:+$/, "")}:bull`;
    this.queue = new Queue(STRIPE_QUEUE, { connection: this.connection(), prefix: this.prefix });
    this.queue.on("error", (e) => this.log.error(e.message));
  }

  /** BullMQ needs its own connection with maxRetriesPerRequest = null (and no ioredis keyPrefix: BullMQ has its own `prefix`). */
  connection(): Redis {
    const c = new Redis(this.cfg.url, { maxRetriesPerRequest: null });
    c.on("error", (e) => this.log.error(e.message));
    this.connections.push(c);
    return c;
  }

  /** Retry one stored event automatically: BullMQ tries it up to 5 times with exponential backoff. Rejects when Redis is unreachable. */
  async enqueueRetry(eventId: string): Promise<void> {
    await this.queue.add(
      RETRY_JOB,
      { eventId },
      {
        attempts: RETRY_ATTEMPTS,
        backoff: { type: "exponential", delay: RETRY_BACKOFF_MS },
        removeOnComplete: 1000,
        removeOnFail: 5000,
        jobId: `retry-${eventId}-${Date.now()}`, // unique per failure: an older failed job never blocks a new one
      },
    );
  }

  /** The daily reconciliation: one repeatable job (safe to call on every start). */
  async scheduleReconciliation(cron: string, tz: string): Promise<void> {
    await this.queue.upsertJobScheduler(
      "reconcile-subscriptions-daily",
      { pattern: cron, tz },
      { name: RECONCILE_JOB, data: {}, opts: { attempts: 3, backoff: { type: "exponential", delay: 60_000 }, removeOnComplete: 30, removeOnFail: 30 } },
    );
  }

  async onApplicationShutdown() {
    await this.queue.close().catch(() => undefined);
    await Promise.all(this.connections.map((c) => c.quit().catch(() => undefined)));
  }
}
