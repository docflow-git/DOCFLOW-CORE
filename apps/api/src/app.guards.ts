import { Provider } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { JwtAuthGuard } from "./common/guards/jwt-auth.guard";
import { RateLimitGuard } from "./common/guards/rate-limit.guard";
import { rateLimitStorageProvider } from "./common/providers/rate-limit-storage.provider";

/**
 * App-wide security providers. The two APP_GUARDs run in the order listed: auth first, then the
 * rate limiter (it needs `req.user`). Keep them in ONE list, because Nest runs APP_GUARDs in registration order.
 */
export const GLOBAL_GUARDS: Provider[] = [
  rateLimitStorageProvider,
  RateLimitGuard,
  { provide: APP_GUARD, useClass: JwtAuthGuard },
  { provide: APP_GUARD, useExisting: RateLimitGuard },
];
