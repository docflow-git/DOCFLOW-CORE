import { Provider } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { JwtAuthGuard } from "./common/guards/jwt-auth.guard";
import { IpRateLimitGuard, RateLimitGuard } from "./common/guards/rate-limit.guard";
import { rateLimitStorageProvider } from "./common/providers/rate-limit-storage.provider";

/**
 * App-wide security providers. Nest runs APP_GUARDs in registration order, so keep them in ONE list, in this order:
 *   1. IpRateLimitGuard: per-IP ceiling BEFORE auth, so requests with no token or a bad token are counted too.
 *   2. JwtAuthGuard: verifies the token and sets `req.user`.
 *   3. RateLimitGuard: per user / staff member / service client (it needs `req.user`).
 */
export const GLOBAL_GUARDS: Provider[] = [
  rateLimitStorageProvider,
  IpRateLimitGuard,
  RateLimitGuard,
  { provide: APP_GUARD, useExisting: IpRateLimitGuard },
  { provide: APP_GUARD, useClass: JwtAuthGuard },
  { provide: APP_GUARD, useExisting: RateLimitGuard },
];
