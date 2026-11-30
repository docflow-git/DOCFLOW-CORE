import { BadGatewayException, Inject, Injectable, Logger } from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import staffConfig from "./staff.config";

export interface KcUser {
  id: string;
  username?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  enabled?: boolean;
  createdTimestamp?: number;
  requiredActions?: string[];
}

/** Thin client for the Keycloak admin REST API of the docflow-admin realm, using the core-admin-api service account. */
@Injectable()
export class KeycloakAdminService {
  private readonly log = new Logger("KeycloakAdmin");
  private token?: { value: string; expiresAt: number };

  constructor(@Inject(staffConfig.KEY) private readonly cfg: ConfigType<typeof staffConfig>) {}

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

  private async call(path: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set("authorization", `Bearer ${await this.accessToken()}`);
    if (init.body) headers.set("content-type", "application/json");
    return fetch(`${this.adminBase}${path}`, { ...init, headers }).catch((e) => {
      this.log.error(`${init.method ?? "GET"} ${path} failed: ${e}`);
      throw new BadGatewayException("Identity provider unreachable");
    });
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
      body: JSON.stringify({ username: email, email, enabled: true, emailVerified: false, requiredActions: ["UPDATE_PASSWORD", "UPDATE_PROFILE"] }),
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
      client_id: this.cfg.loginClientId,
      redirect_uri: `${this.cfg.adminUrl}/`,
      lifespan: String(this.cfg.inviteLifespanSeconds),
    });
    await this.ok(
      await this.call(`/users/${userId}/execute-actions-email?${q}`, { method: "PUT", body: JSON.stringify(["UPDATE_PASSWORD", "UPDATE_PROFILE"]) }),
      "send the invitation email",
    );
  }

  async deleteUser(userId: string): Promise<void> {
    const res = await this.call(`/users/${userId}`, { method: "DELETE" });
    if (res.status === 404) return;
    await this.ok(res, "delete user");
  }
}
