import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { IS_PUBLIC_KEY } from "../decorators/public.decorator";
import type { AuthUser } from "../../modules/auth/auth.types";
import { KeycloakJwtService } from "../../modules/auth/keycloak-jwt.service";
import { ROLES_KEY } from "../../modules/auth/roles.decorator";

// Case-insensitive on purpose: Express matches routes regardless of case, so /API/V1/ADMIN/... still reaches an admin
// controller and must be treated as an admin route here too (covered by jwt-auth.guard.spec.ts).
const ADMIN_ROUTE = /^\/(api\/)?(v1\/)?admin(\/|$)/i;
const DEFAULT_ADMIN_ROLES = ["platform_admin", "support"];

/**
 * Global guard.
 *  - @Public() routes are open.
 *  - /admin/* accepts ONLY docflow-admin tokens with platform_admin or support (or the roles in @Roles()), and, when
 *    STAFF_MFA_ENFORCED is on, only tokens issued after MFA (acr = STAFF_REQUIRED_ACR, default "mfa"): 403 MFA_REQUIRED.
 *  - everything else accepts ONLY docflow (customer) tokens.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: KeycloakJwtService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (ctx.getType() !== "http") return true;
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) throw new UnauthorizedException("Missing bearer token");

    const { realm, payload } = await this.jwt.verify(header.slice(7));

    const isAdminRoute = ADMIN_ROUTE.test(req.path);
    if (isAdminRoute !== (realm === "admin")) throw new ForbiddenException("Token not valid for this route");

    const user: AuthUser = {
      id: payload.sub!,
      realm,
      email: payload.email,
      emailVerified: payload.email_verified === true,
      locale: typeof payload.locale === "string" ? payload.locale : undefined,
      firstName: payload.given_name,
      lastName: payload.family_name,
      username: payload.preferred_username,
      azp: typeof payload.azp === "string" ? payload.azp : undefined,
      roles: realm === "admin" ? (payload.realm_access?.roles ?? []) : [],
    };

    if (isAdminRoute) {
      const allowed = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, targets) ?? DEFAULT_ADMIN_ROLES;
      if (!allowed.some((r) => user.roles.includes(r))) throw new ForbiddenException("Insufficient role");

      // Staff MFA (STAFF_MFA_ENFORCED): the token must come from a login that passed the TOTP step. Keycloak's
      // staff-browser flow sets acr "mfa" only then; a password-only token has acr "pwd" (or none).
      const mfa = this.jwt.staffMfa;
      if (mfa?.enforced && payload.acr !== mfa.requiredAcr) {
        throw new ForbiddenException({ message: "Sign in again with your authenticator code", code: "MFA_REQUIRED" });
      }
    }

    req.user = user;
    return true;
  }
}
