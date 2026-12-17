import { BadGatewayException, Inject, Injectable, Logger } from "@nestjs/common";
import staffConfig from "./staff.config";

/** What this client needs to reach one realm's admin API. Staff and customer realms each get their own instance. */
export interface KeycloakAdminSettings {
  baseUrl: string;
  realm: string;
  clientId: string;
  clientSecret?: string;
  /** Staff invitation only (sendInviteEmail). */
  loginClientId?: string;
  adminUrl?: string;
  inviteLifespanSeconds?: number;
}

export interface KcUser {
  id: string;
  username?: string;
  email?: string;
  emailVerified?: boolean;
  firstName?: string;
  lastName?: string;
  enabled?: boolean;
  createdTimestamp?: number;
  requiredActions?: string[];
}

/**
 * What a new staff member must do before their first token: set a password, fill in their name, and set up TOTP
 * (staff MFA: the staff-browser flow also forces TOTP at login, this makes it part of the invitation itself).
 */
export const STAFF_INVITE_ACTIONS = ["UPDATE_PASSWORD", "UPDATE_PROFILE", "CONFIGURE_TOTP"];

/** Thin client for the Keycloak admin REST API of one realm (docflow-admin by default), using a service account. */
@Injectable()
export class KeycloakAdminService {
  private readonly log = new Logger("KeycloakAdmin");
  private token?: { value: string; expiresAt: number };

  constructor(@Inject(staffConfig.KEY) private readonly cfg: KeycloakAdminSettings) {}

  private get adminBase() { return `${this.cfg.baseUrl}/admin/realms/${this.cfg.realm}`; }

  private async accessToken(): Promise<string> {
    if (this.token && this.token.expiresAt > Date.now() + 10_000) return this.token.value;
    const res = await fetch(`${this.cfg.baseUrl}/realms/${this.cfg.realm}/protocol/openid-connect/token`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "client_credentials", client_id: this.cfg.clientId, client_secret: this.cfg.clientSecret ?? "" }),
    }).catch((e) => { this.log.error(`token request failed: ${e}`); throw new BadGatewayException("Identity provider unreachable"); });
    if (!res.ok) { this.log.error(`token request -> ${res.status}`); throw new BadGatewayException("Identity provider rejected the service account"); }
    const body = (await res.json()) as { access_token: string; expires_in: number };
    this.token = { value: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 };
    return this.token.value;
  }

  private async call(path: string, init: RequestInit = {}, retried = false): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set("authorization", `Bearer ${await this.accessToken()}`);
    if (init.body) headers.set("content-type", "application/json");
    const res = await fetch(`${this.adminBase}${path}`, { ...init, headers }).catch((e) => {
      this.log.error(`${init.method ?? "GET"} ${path} failed: ${e}`);
      throw new BadGatewayException("Identity provider unreachable");
    });
    // A cached token Keycloak no longer accepts (realm or client changed, e.g. the kc-admin-api scope added for the
    // 26.8.2 admin audience check, keys rotated): get a new one and try once more instead of failing for up to 5 minutes.
    if (res.status === 401 && !retried) {
      this.token = undefined;
      return this.call(path, init, true);
    }
    return res;
  }

  private async ok(res: Response, what: string): Promise<Response> {
    if (res.ok) return res;
    this.log.error(`${what} -> ${res.status} ${await res.text().catch(() => "")}`);
    throw new BadGatewayException(`Identity provider error while trying to ${what}`);
  }

  async findByEmail(email: string): Promise<KcUser | undefined> {
    const res = await this.ok(await this.call(`/users?email=${encodeURIComponent(email)}&exact=true`), "look up user");
    return ((await res.json()) as KcUser[])[0];
  }

  async getUser(id: string): Promise<KcUser | undefined> {
    const res = await this.call(`/users/${id}`);
    if (res.status === 404) return undefined;
    return (await this.ok(res, "load user")).json() as Promise<KcUser>;
  }

  async usersWithRole(role: string): Promise<KcUser[]> {
    const res = await this.ok(await this.call(`/roles/${role}/users?max=500`), "list users of a role");
    return (await res.json()) as KcUser[];
  }

  /** Creates the user (must set a password + profile on first login) and returns its id. */
  async createStaffUser(email: string): Promise<string> {
    const res = await this.call(`/users`, {
      method: "POST",
      body: JSON.stringify({ username: email, email, enabled: true, emailVerified: false, requiredActions: STAFF_INVITE_ACTIONS }),
    });
    await this.ok(res, "create user");
    const id = res.headers.get("location")?.split("/").pop();
    if (!id) throw new BadGatewayException("Identity provider did not return the new user id");
    return id;
  }

  async assignRole(userId: string, role: string): Promise<void> {
    const roleRes = await this.ok(await this.call(`/roles/${role}`), "load role");
    const rep = (await roleRes.json()) as { id: string; name: string };
    await this.ok(
      await this.call(`/users/${userId}/role-mappings/realm`, { method: "POST", body: JSON.stringify([{ id: rep.id, name: rep.name }]) }),
      "assign role",
    );
  }

  /** Emails the "set your password" link (Keycloak sends it through the realm SMTP; Mailpit in dev). */
  async sendInviteEmail(userId: string): Promise<void> {
    const q = new URLSearchParams({
      client_id: this.cfg.loginClientId ?? "",
      redirect_uri: `${this.cfg.adminUrl}/`,
      lifespan: String(this.cfg.inviteLifespanSeconds),
    });
    await this.ok(
      await this.call(`/users/${userId}/execute-actions-email?${q}`, { method: "PUT", body: JSON.stringify(STAFF_INVITE_ACTIONS) }),
      "send the invitation email",
    );
  }

  /**
   * Creates a customer: enabled, email not verified, NO password. Returns the new id, or undefined when the email is
   * already taken (409), which happens when two invites for the same address race.
   */
  async createCustomerUser(u: { email: string; firstName: string; lastName: string }): Promise<string | undefined> {
    const res = await this.call(`/users`, {
      method: "POST",
      body: JSON.stringify({ username: u.email, email: u.email, firstName: u.firstName, lastName: u.lastName, enabled: true, emailVerified: false }),
    });
    if (res.status === 409) return undefined;
    await this.ok(res, "create user");
    const id = res.headers.get("location")?.split("/").pop();
    if (!id) throw new BadGatewayException("Identity provider did not return the new user id");
    return id;
  }

  /** Keycloak emails the person a one-time link for these actions (through the realm SMTP). The link is never returned to callers. */
  async executeActionsEmail(userId: string, o: { actions: string[]; clientId: string; redirectUri: string; lifespanSeconds: number }): Promise<void> {
    const q = new URLSearchParams({ client_id: o.clientId, redirect_uri: o.redirectUri, lifespan: String(o.lifespanSeconds) });
    await this.ok(await this.call(`/users/${userId}/execute-actions-email?${q}`, { method: "PUT", body: JSON.stringify(o.actions) }), "send the invitation email");
  }

  /** True once the person has set a password. An invited account has none until they use the emailed link. */
  async hasPassword(userId: string): Promise<boolean> {
    const res = await this.ok(await this.call(`/users/${userId}/credentials`), "read credentials");
    return ((await res.json()) as { type?: string }[]).some((c) => c.type === "password");
  }

  async deleteUser(userId: string): Promise<void> {
    const res = await this.call(`/users/${userId}`, { method: "DELETE" });
    if (res.status === 404) return;
    await this.ok(res, "delete user");
  }

  /** Realm role names of one user (not composites). */
  async realmRoles(userId: string): Promise<string[]> {
    const res = await this.ok(await this.call(`/users/${userId}/role-mappings/realm`), "load the user's roles");
    return ((await res.json()) as { name: string }[]).map((r) => r.name);
  }

  /** Removes every TOTP credential of the user. Returns how many were removed. */
  async removeOtpCredentials(userId: string): Promise<number> {
    const res = await this.ok(await this.call(`/users/${userId}/credentials`), "load the user's credentials");
    const otp = ((await res.json()) as { id: string; type: string }[]).filter((c) => c.type === "otp");
    for (const c of otp) {
      const del = await this.call(`/users/${userId}/credentials/${c.id}`, { method: "DELETE" });
      if (del.status !== 404) await this.ok(del, "remove the authenticator");
    }
    return otp.length;
  }

  /** Adds a required action (e.g. CONFIGURE_TOTP) to the user, keeping the ones they already have. */
  async addRequiredAction(userId: string, action: string): Promise<void> {
    const user = await this.getUser(userId);
    if (!user) throw new BadGatewayException("Identity provider lost the user");
    const requiredActions = [...new Set([...(user.requiredActions ?? []), action])];
    await this.ok(await this.call(`/users/${userId}`, { method: "PUT", body: JSON.stringify({ requiredActions }) }), "update the user's required actions");
  }

  /** Ends every session of the user (their refresh tokens stop working; access tokens expire within 5 minutes). */
  async logoutUser(userId: string): Promise<void> {
    await this.ok(await this.call(`/users/${userId}/logout`, { method: "POST" }), "sign the user out");
  }
}
