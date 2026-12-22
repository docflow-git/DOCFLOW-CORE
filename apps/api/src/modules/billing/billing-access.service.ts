import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
import type { AuthUser } from "../auth/auth.types";
import { notYours } from "./billing-errors";

export interface Owner { userId: string; email: string; orgId: string; orgName: string; stripeCustomerId: string | null; orgStatus: string }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Billing is for the organisation owner. An unknown id, a malformed id and somebody else's organisation all give the same 403. */
@Injectable()
export class BillingAccessService {
  constructor(private readonly ds: DataSource) {}

  async requireOwner(user: AuthUser, orgId: string): Promise<Owner> {
    if (user.realm !== "customer" || !UUID.test(orgId ?? "")) throw notYours();
    const [r] = await this.ds.query(
      `SELECT u.id AS "userId", u.email, o.id AS "orgId", o.name AS "orgName", o.stripe_customer_id AS "stripeCustomerId", o.status AS "orgStatus"
         FROM users u JOIN organisations o ON o.owner_user_id = u.id
        WHERE u.keycloak_sub = $1 AND u.status = 'active' AND o.id = $2`,
      [user.id, orgId],
    );
    if (!r) throw notYours();
    return r as Owner;
  }
}
