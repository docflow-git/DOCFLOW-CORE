import { Logger, Provider } from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import { ThrottlerStorage, ThrottlerStorageService } from "@nestjs/throttler";
import { ThrottlerStorageRedisService } from "@nest-lab/throttler-storage-redis";
import rateLimitConfig from "../../config/rate-limit.config";

/** Counter storage for the rate limiter: memory (default) or redis, chosen by RATE_LIMIT_STORE. */
export const rateLimitStorageProvider: Provider = {
  provide: ThrottlerStorage,
  inject: [rateLimitConfig.KEY],
  useFactory: (cfg: ConfigType<typeof rateLimitConfig>): ThrottlerStorage => {
    const logger = new Logger("RateLimit");
    if (!cfg.enabled) {
      logger.log("Rate limiting is DISABLED (RATE_LIMIT_ENABLED=false)");
      return new ThrottlerStorageService();
    }
    if (cfg.store === "redis") {
      logger.log("Rate limiting enabled, store=redis");
      // Its own connection (owned and closed by the storage service); not the app's prefixed REDIS_CLIENT.
      return new ThrottlerStorageRedisService(cfg.redisUrl);
    }
    logger.log("Rate limiting enabled, store=memory (single instance only, counters reset on restart)");
    if (process.env.NODE_ENV === "production") logger.warn("In-memory rate limiting in production: use RATE_LIMIT_STORE=redis");
    return new ThrottlerStorageService();
  },
};
