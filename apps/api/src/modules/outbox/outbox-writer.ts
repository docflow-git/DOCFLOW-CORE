import type { EntityManager } from "typeorm";

export type OutboxAggregate = "subscription" | "organisation" | "user" | "member";

export interface OutboxEventInput {
  eventType: string;
  aggregateType: OutboxAggregate;
  aggregateId: string;
  /** The row's `version` AFTER the update that caused the event (UPDATE ... RETURNING version). Products ignore older versions. */
  aggregateVersion: number;
  orgId: string | null;
  /** Product code: kyb | workspace | einvoice | suite */
  destination: string;
  payload: object;
}

/**
 * The only way events get into `outbox_events`, for subscriptions, organisations, users and members alike.
 * A missing or non-positive version is refused here with a clear message, instead of the database's "not-null" error,
 * so a caller that read the version from the wrong place (see firstRow) fails in its own tests.
 */
export async function writeOutboxEvent(m: Pick<EntityManager, "query">, e: OutboxEventInput): Promise<void> {
  if (!Number.isInteger(e.aggregateVersion) || e.aggregateVersion < 1) {
    throw new Error(`outbox: no aggregate_version for ${e.aggregateType} ${e.aggregateId} (${e.eventType}); read it with UPDATE ... RETURNING version`);
  }
  await m.query(
    `INSERT INTO outbox_events (event_type, aggregate_type, aggregate_id, aggregate_version, org_id, destination, payload)
     VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
    [e.eventType, e.aggregateType, e.aggregateId, e.aggregateVersion, e.orgId, e.destination, JSON.stringify(e.payload)],
  );
}
