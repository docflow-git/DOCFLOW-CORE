import { CanActivate, ExecutionContext, HttpException, HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import { Reflector } from "@nestjs/core";
import { ThrottlerStorage } from "@nestjs/throttler";
import { THROTTLER_SKIP } from "@nestjs/throttler/dist/throttler.constants";
import type { Request, Response } from "express";
import { ensureRequestId } from "../utils/request-id";
import rateLimitConfig from "../../config/rate-limit.config";
import type { AuthUser } from "../../modules/auth/auth.types";
import { BILLING_LIMIT_KEY, INVITE_LIMIT_KEY, ORG_CREATE_LIMIT_KEY } from "../decorators/rate-limit.decorator";

/** Key kinds, also used in logs: user, staff, client (service), org, ip. */
type KeyType = "u" | "s" | "c" | "o" | "ip";

interface Check {
  /** Separate counter per bucket, so reads, writes and special limits never share a number. */
  bucket: string;
  keyType: KeyType;
  id: string;
  limit: number;
  ttlMs: number;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
// Case-insensitive: Express routes ignore case, so /API/V1/ADMIN/... is still an admin route (see JwtAuthGuard).
const AREA = /^\/(?:api\/)?(?:v1\/)?(admin|internal)(?:\/|$)/i;
const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

type Req = Request & { id?: string; user?: AuthUser };

/** Skipped routes: @SkipThrottle() (health, Stripe webhook). Both guards honour it. */
function skipped(reflector: Reflector, ctx: ExecutionContext) {
  return !!reflector.getAllAndOverride<boolean>(`${THROTTLER_SKIP}default`, [ctx.getHandler(), ctx.getClass()]);
}

/**
 * Counts one hit in every check. If any is over its limit: 429 with Retry-After, the RateLimit-* headers and the JSON body.
 * `headersOnSuccess`: also set RateLimit-* when the request passes (the per-IP guard leaves that to the main guard).
 */
async function consume(storage: ThrottlerStorage, logger: Logger, req: Req, res: Response, checks: Check[], headersOnSuccess: boolean) {
  const requestId = ensureRequestId(req, res);
  let tightest: { check: Check; remaining: number; reset: number } | undefined;
  for (const check of checks) {
    const record = await storage.increment(`${check.bucket}:${check.keyType}:${check.id}`, check.ttlMs, check.limit, check.ttlMs, check.bucket);
    const remaining = record.isBlocked ? 0 : Math.max(0, check.limit - record.totalHits);
    const reset = Math.max(1, record.isBlocked ? record.timeToBlockExpire : record.timeToExpire);
    if (!tightest || remaining < tightest.remaining) tightest = { check, remaining, reset };

    if (record.isBlocked) {
      setHeaders(res, tightest);
      res.setHeader("Retry-After", String(reset));
      logger.warn(`429 requestId=${requestId} keyType=${check.keyType} bucket=${check.bucket} route=${req.method} ${req.route?.path ?? req.path}`);
      throw new HttpException(
        { error: "too_many_requests", message: `Too many requests. Try again in ${reset} seconds.`, requestId },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
  if (tightest && headersOnSuccess) setHeaders(res, tightest);
}

function setHeaders(res: Response, t: { check: Check; remaining: number; reset: number }) {
  res.setHeader("RateLimit-Limit", String(t.check.limit));
  res.setHeader("RateLimit-Remaining", String(t.remaining));
  res.setHeader("RateLimit-Reset", String(t.reset));
}

const clientIp = (req: Req) => req.ip ?? req.socket.remoteAddress ?? "unknown";

/**
 * Global guard registered FIRST, before JwtAuthGuard: a per-IP ceiling (RL_IP_PER_MIN, default 300) on every request,
 * so requests with no token or a bad token (which JwtAuthGuard turns into 401/403) are counted too.
 * The IP comes from TRUST_PROXY (see main.ts). On success it sets no headers: RateLimitGuard reports the per-user limit.
 */
@Injectable()
export class IpRateLimitGuard implements CanActivate {
  private readonly logger = new Logger("RateLimit");

  constructor(
    private readonly reflector: Reflector,
    @Inject(ThrottlerStorage) private readonly storage: ThrottlerStorage,
    @Inject(rateLimitConfig.KEY) private readonly cfg: ConfigType<typeof rateLimitConfig>,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (ctx.getType() !== "http" || !this.cfg.enabled || skipped(this.reflector, ctx)) return true;
    const http = ctx.switchToHttp();
    const req = http.getRequest<Req>();
    const check: Check = { bucket: "ip", keyType: "ip", id: clientIp(req), limit: this.cfg.limits.ipPerMin, ttlMs: MINUTE };
    await consume(this.storage, this.logger, req, http.getResponse<Response>(), [check], false);
    return true;
  }
}

/**
 * Global guard, registered AFTER JwtAuthGuard so `req.user` is already set.
 * Who is counted:
 *   /admin/*     -> s:<staff id>      RL_ADMIN_PER_MIN
 *   /internal/*  -> c:<azp>           RL_INTERNAL_PER_MIN
 *   other routes -> u:<user id>       RL_READ_PER_MIN (GET) / RL_WRITE_PER_MIN (everything else)
 *   no user      -> ip:<client ip>    RL_ANON_PER_MIN
 * @OrgCreateLimit() / @BillingLimit() / @InviteLimit() add a second, stricter counter on top.
 * Use @SkipThrottle() from @nestjs/throttler to exempt a route (health, webhooks): it skips IpRateLimitGuard too.
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly logger = new Logger("RateLimit");

  constructor(
    private readonly reflector: Reflector,
    @Inject(ThrottlerStorage) private readonly storage: ThrottlerStorage,
    @Inject(rateLimitConfig.KEY) private readonly cfg: ConfigType<typeof rateLimitConfig>,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (ctx.getType() !== "http" || !this.cfg.enabled || skipped(this.reflector, ctx)) return true;
    const http = ctx.switchToHttp();
    const req = http.getRequest<Req>();
    await consume(this.storage, this.logger, req, http.getResponse<Response>(), this.checksFor(req, [ctx.getHandler(), ctx.getClass()]), true);
    return true;
  }

  private checksFor(req: Req, targets: Parameters<Reflector["get"]>[1][]): Check[] {
    const { limits } = this.cfg;
    const user = req.user;
    const area = AREA.exec(req.path)?.[1]?.toLowerCase();
    const isRead = READ_METHODS.has(req.method);

    let main: Check;
    if (area === "admin" && user?.realm === "admin") {
      main = { bucket: "admin", keyType: "s", id: user.id, limit: limits.adminPerMin, ttlMs: MINUTE };
    } else if (area === "internal" && user?.azp) {
      main = { bucket: "internal", keyType: "c", id: user.azp, limit: limits.internalPerMin, ttlMs: MINUTE };
    } else if (user && !area) {
      main = isRead
        ? { bucket: "read", keyType: "u", id: user.id, limit: limits.readPerMin, ttlMs: MINUTE }
        : { bucket: "write", keyType: "u", id: user.id, limit: limits.writePerMin, ttlMs: MINUTE };
    } else {
      main = { bucket: "anon", keyType: "ip", id: clientIp(req), limit: limits.anonPerMin, ttlMs: MINUTE };
    }

    const checks = [main];
    if (user && this.reflector.getAllAndOverride<boolean>(ORG_CREATE_LIMIT_KEY, targets)) {
      checks.push({ bucket: "org-create", keyType: "u", id: user.id, limit: limits.orgCreatePerHour, ttlMs: HOUR });
    }
    if (user && this.reflector.getAllAndOverride<boolean>(BILLING_LIMIT_KEY, targets)) {
      // The org comes from the route (:orgId). Without one, fall back to the user so the limit still applies.
      const orgId = typeof req.params?.orgId === "string" ? req.params.orgId : undefined;
      checks.push(
        orgId
          ? { bucket: "billing", keyType: "o", id: orgId, limit: limits.billingPerMin, ttlMs: MINUTE }
          : { bucket: "billing", keyType: "u", id: user.id, limit: limits.billingPerMin, ttlMs: MINUTE },
      );
    }
    if (user?.azp && this.reflector.getAllAndOverride<boolean>(INVITE_LIMIT_KEY, targets)) {
      checks.push({ bucket: "invite", keyType: "c", id: user.azp, limit: limits.invitePerMin, ttlMs: MINUTE });
    }
    return checks;
  }
}
