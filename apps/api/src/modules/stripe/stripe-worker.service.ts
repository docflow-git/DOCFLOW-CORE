import { Injectable, Logger, OnApplicationShutdown, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Job, Worker } from "bullmq";
import { SubscriptionReconcilerService } from "./subscription-reconciler.service";
import { RECONCILE_JOB, RETRY_JOB, STRIPE_QUEUE, StripeQueueService } from "./stripe-queue.service";
import { StripeWebhookService } from "./stripe-webhook.service";

/** Runs the queued jobs: "retry-event" (a failed Stripe event) and "reconcile" (the daily check against Stripe). */
@Injectable()
export class StripeWorker implements OnModuleInit, OnApplicationShutdown {
  private readonly log = new Logger("StripeWorker");
  private worker?: Worker;

  constructor(
    private readonly queues: StripeQueueService,
    private readonly webhook: StripeWebhookService,
    private readonly reconciler: SubscriptionReconcilerService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    if (process.env.QUEUES_DISABLED === "true") return; // tests and one-off scripts
    this.worker = new Worker(STRIPE_QUEUE, (job) => this.process(job), { connection: this.queues.connection(), prefix: this.queues.prefix, concurrency: 2 });
    this.worker.on("error", (e) => this.log.error(e.message));
    this.worker.on("failed", (job, e) => this.log.warn(`${job?.name} ${job?.id} failed (try ${job?.attemptsMade}/${job?.opts.attempts}): ${e.message}`));
    this.queues
      .scheduleReconciliation(this.config.get<string>("RECONCILE_CRON") ?? "0 3 * * *", this.config.get<string>("RECONCILE_TZ") ?? "Asia/Dubai")
      .catch((e: Error) => this.log.error(`Could not schedule the daily reconciliation: ${e.message}`));
  }

  /** Throwing makes BullMQ try again later (retry-event). */
  async process(job: Pick<Job, "name" | "data">): Promise<unknown> {
    if (job.name === RETRY_JOB) return this.webhook.processStored(String(job.data.eventId));
    if (job.name === RECONCILE_JOB) return this.reconciler.run();
    throw new Error(`Unknown job ${job.name}`);
  }

  async onApplicationShutdown() {
    await this.worker?.close().catch(() => undefined);
  }
}
