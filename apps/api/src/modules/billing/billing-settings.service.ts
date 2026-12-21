import { Injectable } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";
import { z } from "zod";
import type { AuthUser } from "../auth/auth.types";
import { rateToBp } from "./pricing/money";

export interface BillingSettings {
  vatRate: string; vatBp: number; proformaValidityDays: number; gracePeriodDays: number;
  secondApprovalThreshold: string | null; bankDetails: Record<string, unknown>;
  workspaceChargingEnabled: boolean; receiptMaxBytes: number; quoteTtlMinutes: number; walletVatTreatment: string; financeEmail: string | null;
}

export const SettingsPatch = z.object({
  vatRate: z.string().regex(/^0(\.\d{1,4})?$/, "A rate between 0 and 0.9999, e.g. 0.05").optional(),
  proformaValidityDays: z.number().int().min(1).max(90).optional(),
  gracePeriodDays: z.number().int().min(0).max(90).optional(),
  secondApprovalThreshold: z.string().regex(/^\d+(\.\d{1,2})?$/).nullable().optional(),
  bankDetails: z.record(z.string(), z.string().max(200)).optional(),
  workspaceChargingEnabled: z.boolean().optional(),
  receiptMaxBytes: z.number().int().min(1024).max(20971520).optional(),
  financeEmail: z.string().trim().email().max(200).nullable().optional(),
  quoteTtlMinutes: z.number().int().min(1).max(1440).optional(),
}).strict();
export type SettingsPatchInput = z.infer<typeof SettingsPatch>;

const KINDS = { proforma: "PF", tax_invoice: "INV", credit_note: "CN" } as const;

/** Configuration the admin can change without a release (VAT rate, proforma validity, grace period, approval threshold, bank details). */
@Injectable()
export class BillingSettingsService {
  constructor(private readonly ds: DataSource) {}

  async get(m?: EntityManager): Promise<BillingSettings> {
    const [r] = await (m ?? this.ds).query(`SELECT * FROM billing_settings WHERE id`);
    return {
      vatRate: r.vat_rate, vatBp: rateToBp(r.vat_rate), proformaValidityDays: r.proforma_validity_days, gracePeriodDays: r.grace_period_days,
      secondApprovalThreshold: r.second_approval_threshold, bankDetails: r.bank_details, workspaceChargingEnabled: r.workspace_charging_enabled,
      receiptMaxBytes: r.receipt_max_bytes, quoteTtlMinutes: r.quote_ttl_minutes, walletVatTreatment: r.wallet_vat_treatment, financeEmail: r.finance_email ?? null,
    };
  }

  async update(actor: AuthUser, patch: SettingsPatchInput): Promise<BillingSettings> {
    const before = await this.get();
    const cols: Record<string, string> = {
      vatRate: "vat_rate", proformaValidityDays: "proforma_validity_days", gracePeriodDays: "grace_period_days",
      secondApprovalThreshold: "second_approval_threshold", bankDetails: "bank_details", workspaceChargingEnabled: "workspace_charging_enabled",
      receiptMaxBytes: "receipt_max_bytes", quoteTtlMinutes: "quote_ttl_minutes", financeEmail: "finance_email",
    };
    const sets: string[] = []; const params: unknown[] = []; const changes: Record<string, [unknown, unknown]> = {};
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) continue;
      params.push(k === "bankDetails" ? JSON.stringify(v) : v);
      sets.push(`${cols[k]} = $${params.length}${k === "bankDetails" ? "::jsonb" : ""}`);
      changes[k] = [(before as unknown as Record<string, unknown>)[k], v];
    }
    if (!sets.length) return before;
    params.push(actor.id);
    await this.ds.transaction(async (m) => {
      await m.query(`UPDATE billing_settings SET ${sets.join(", ")}, updated_by = $${params.length} WHERE id`, params);
      await m.query(
        `INSERT INTO audit_log (actor_type, actor_id, actor_email, action, target_type, target_id, changes, metadata)
         VALUES ('staff', $1, $2, 'settings.updated', 'settings', 'billing', $3::jsonb, '{}'::jsonb)`,
        [actor.id, actor.email ?? null, JSON.stringify(changes)],
      );
    });
    return this.get();
  }

  /** Atomic, gap-free per kind and year: DF-PF-2026-000001. */
  async nextNumber(m: EntityManager, kind: keyof typeof KINDS, now = new Date()): Promise<string> {
    const year = now.getUTCFullYear();
    const [row] = await m.query(
      `INSERT INTO invoice_sequences (kind, year, last_value) VALUES ($1, $2, 1)
       ON CONFLICT (kind, year) DO UPDATE SET last_value = invoice_sequences.last_value + 1 RETURNING last_value`,
      [kind, year],
    );
    return `DF-${KINDS[kind]}-${year}-${String(row.last_value).padStart(6, "0")}`;
  }
}
