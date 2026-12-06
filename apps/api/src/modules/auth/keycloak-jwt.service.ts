import { Inject, Injectable, Logger, UnauthorizedException } from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import { createRemoteJWKSet, decodeJwt, jwtVerify, type JWTPayload } from "jose";
import authConfig from "./auth.config";
import type { AuthRealm } from "./auth.types";

type Jwks = ReturnType<typeof createRemoteJWKSet>;

/** Verifies Keycloak access tokens from either realm (signature, issuer, expiry, audience). */
@Injectable()
export class KeycloakJwtService {
  private readonly log = new Logger("Auth");
  private readonly realms: Record<AuthRealm, { issuer: string; jwks: Jwks }>;

  constructor(@Inject(authConfig.KEY) private readonly cfg: ConfigType<typeof authConfig>) {
    const build = (issuer: string) => ({
      issuer,
      jwks: createRemoteJWKSet(new URL(`${issuer}/protocol/openid-connect/certs`)),
    });
    this.realms = { customer: build(cfg.customer.issuer), admin: build(cfg.admin.issuer) };
  }

  async verify(token: string): Promise<{ realm: AuthRealm; payload: JWTPayload & Record<string, any> }> {
    let realm: AuthRealm;
    try {
      // The issuer is read before verification only to pick the realm's keys; it is then enforced by jwtVerify.
      const iss = decodeJwt(token).iss;
      const found = (Object.keys(this.realms) as AuthRealm[]).find((r) => this.realms[r].issuer === iss);
      if (!found) throw new Error("unknown issuer");
      realm = found;
    } catch {
      throw new UnauthorizedException("Invalid token");
    }

    try {
      const { issuer, jwks } = this.realms[realm];
      const { payload } = await jwtVerify(token, jwks, { issuer, audience: this.cfg.audience });
      return { realm, payload };
    } catch (e) {
      // The client only sees a generic 401; the real reason (audience, issuer, expiry, JWKS unreachable) goes to the log.
      const err = e as { code?: string; claim?: string; message?: string };
      this.log.warn(`Token rejected for realm=${realm}: ${err.code ?? "error"}${err.claim ? ` (${err.claim})` : ""} ${err.message ?? ""}`);
      throw new UnauthorizedException("Invalid or expired token");
    }
  }
}
