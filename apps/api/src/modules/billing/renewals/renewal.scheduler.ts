import { Injectable, Logger, OnApplicationShutdown, OnModuleInit } from "@nestjs/common";
import { RenewalService } from "./renewal.service";

const TICK_MS = 60 * 60 * 1000;

/**
 * Runs the renewal job every hour. The job claims billing_job_runs (job, run_date), so only the first tick of a day (on any
 * API instance) does the work; a run that ended with errors is claimed again by the next tick. Off when QUEUES_DISABLED=true.
 */
@Injectable()
export class RenewalScheduler implements OnModuleInit, OnApplicationShutdown {
  private readonly log = new Logger("RenewalScheduler");
  private timer?: NodeJS.Timeout;
  constructor(private readonly renewals: RenewalService) {}

  onModuleInit() {
    if (process.env.QUEUES_DISABLED === "true") return;
    this.timer = setInterval(() => void this.tick(), TICK_MS);
    this.timer.unref();
    void this.tick();
  }
  onApplicationShutdown() { if (this.timer) clearInterval(this.timer); }

  async tick() {
    try {
      const r = await this.renewals.runDaily();
      if (!r.skipped) this.log.log(`renewals ${r.runDate}: ${JSON.stringify({ ...r, errors: r.errors.length })}`);
    } catch (e) { this.log.error((e as Error).message); }
  }
}
