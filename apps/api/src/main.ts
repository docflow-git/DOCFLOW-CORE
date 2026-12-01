import "reflect-metadata";
import { Logger, VersioningType } from "@nestjs/common";
import { ConfigType } from "@nestjs/config";
import { NestFactory, Reflector } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { AllExceptionsFilter } from "./common/filters/all-exceptions.filter";
import { LoggingInterceptor } from "./common/interceptors/logging.interceptor";
import { ResponseInterceptor } from "./common/interceptors/response.interceptor";
import { requestId } from "./common/middleware/request-id.middleware";
import { ZodValidationPipe } from "./common/pipes/zod-validation.pipe";
import appConfig from "./config/app.config";
import rateLimitConfig from "./config/rate-limit.config";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false, // registered below with an explicit size limit
    rawBody: true, // keeps req.rawBody: Stripe signs the exact bytes of the webhook body
  });
  const cfg = app.get<ConfigType<typeof appConfig>>(appConfig.KEY);
  const rateLimit = app.get<ConfigType<typeof rateLimitConfig>>(rateLimitConfig.KEY, { strict: false });

  // Request id first, so logs, errors and responses all carry it
  app.use(requestId);

  // Security headers
  app.use(helmet());

  // Request body size limit (JSON + form). Larger payloads get 413.
  app.useBodyParser("json", { limit: cfg.bodyLimit });
  app.useBodyParser("urlencoded", { limit: cfg.bodyLimit, extended: true });

  // Client IP comes from X-Forwarded-For only when TRUST_PROXY says so (it keys the rate limiter).
  app.set("trust proxy", rateLimit.trustProxy);

  // /api/v1/...; health probes stay at /health
  app.setGlobalPrefix(cfg.globalPrefix, { exclude: ["health", "health/ready"] });
  app.enableVersioning({ type: VersioningType.URI });

  app.enableCors({
    origin: cfg.corsOrigins,
    credentials: true,
    exposedHeaders: ["x-request-id", "retry-after", "ratelimit-limit", "ratelimit-remaining", "ratelimit-reset"],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  });

  app.useGlobalPipes(new ZodValidationPipe());
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new LoggingInterceptor(), new ResponseInterceptor(app.get(Reflector)));

  app.enableShutdownHooks();

  await app.listen(cfg.port);
  Logger.log(`API listening on :${cfg.port}/${cfg.globalPrefix} (${cfg.env})`, "Bootstrap");
}

bootstrap().catch((err) => {
  Logger.error(err instanceof Error ? err.message : err, undefined, "Bootstrap");
  process.exit(1);
});
