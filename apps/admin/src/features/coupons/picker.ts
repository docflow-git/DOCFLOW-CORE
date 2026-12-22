/** Pure helpers for the plan / organisation pickers on the coupon form. Ids are what gets sent; names are display only. */
export interface PlanFamily {
  productCode: string; familyCode: string; name: string; sortOrder: number | null;
  monthlyPlanId: string | null; monthlyPrice: string | null; yearlyPlanId: string | null; yearlyPrice: string | null; onSale: boolean;
}
export interface PickOption { id: string; label: string; hint: string }

/** One option per plan (a family's monthly and yearly plan are separate ids), optionally limited to one product. */
export function planOptions(families: PlanFamily[], productCode = ''): PickOption[] {
  const out: PickOption[] = [];
  for (const f of families) {
    if (productCode && f.productCode !== productCode) continue;
    if (f.monthlyPlanId) out.push({ id: f.monthlyPlanId, label: `${f.name} · Monthly`, hint: `${f.productCode}${f.monthlyPrice ? ` · AED ${f.monthlyPrice}` : ''}${f.onSale ? '' : ' · off sale'}` });
    if (f.yearlyPlanId) out.push({ id: f.yearlyPlanId, label: `${f.name} · Yearly`, hint: `${f.productCode}${f.yearlyPrice ? ` · AED ${f.yearlyPrice}` : ''}${f.onSale ? '' : ' · off sale'}` });
  }
  return out;
}

export const orgOptions = (orgs: { id: string; name: string; code: string }[]): PickOption[] => orgs.map((o) => ({ id: o.id, label: o.name, hint: o.code }));

/** Case-insensitive match on label or hint. Empty query keeps everything. */
export function filterOptions(options: PickOption[], query: string): PickOption[] {
  const q = query.trim().toLowerCase();
  return q ? options.filter((o) => o.label.toLowerCase().includes(q) || o.hint.toLowerCase().includes(q)) : options;
}

export const toggleId = (ids: string[], id: string): string[] => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);

/** Selected ids as chips: the name when known, a short id otherwise (e.g. a plan since archived). */
export const selectedChips = (ids: string[], options: PickOption[]): PickOption[] => {
  const by = new Map(options.map((o) => [o.id, o]));
  return ids.map((id) => by.get(id) ?? { id, label: `Unknown (${id.slice(0, 8)}…)`, hint: '' });
};

/** Selected plans that no longer belong to the chosen product (they would never match). */
export const plansOutsideProduct = (ids: string[], families: PlanFamily[], productCode: string): string[] => {
  if (!productCode) return [];
  const ok = new Set(planOptions(families, productCode).map((o) => o.id));
  return ids.filter((i) => ok.has(i) === false);
};
