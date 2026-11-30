import { Global, Inject, Logger, Module, OnApplicationShutdown } from "@nestjs/common";
import { ConfigModule, ConfigType } from "@nestjs/config";
import Redis from "ioredis";
import redisConfig from "../config/redis.config";
import { REDIS_CLIENT } from "./redis.constants";

@Global()
@Module({
  imports: [ConfigModule.forFeature(redisConfig)],
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [redisConfig.KEY],
      useFactory: (cfg: ConfigType<typeof redisConfig>) => {
        const logger = new Logger("Redis");
        const client = new Redis(cfg.url, { keyPrefix: cfg.keyPrefix, lazyConnect: false });
        client.on("error", (err) => logger.error(err.message));
        return client;
      },
    },
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule implements OnApplicationShutdown {
  constructor(@Inject(REDIS_CLIENT) private readonly client: Redis) {}

  async onApplicationShutdown() {
    await this.client.quit().catch(() => undefined);
  }
}
