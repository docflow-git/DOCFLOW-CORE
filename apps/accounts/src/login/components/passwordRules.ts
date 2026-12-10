import type { PasswordPolicies } from "keycloakify/login/KcContext";

export type PasswordRule = { id: string; label: string; ok: (password: string, email: string) => boolean };

type Msg = (key: "pwRuleLength" | "pwRuleUpper" | "pwRuleLower" | "pwRuleDigit" | "pwRuleSpecial" | "pwRuleNotEmail", ...args: string[]) => string;

/**
 * The realm password policy as a checklist, so the form shows and checks the same rules Keycloak enforces on the server
 * (realm-docflow.json "passwordPolicy"). Falls back to that policy when Keycloak does not send it.
 */
export function passwordRules(policies: PasswordPolicies | undefined, msg: Msg): PasswordRule[] {
  const p: PasswordPolicies = policies && Object.keys(policies).length > 0 ? policies : { length: 10, upperCase: 1, lowerCase: 1, digits: 1, notEmail: true, notUsername: true };
  const count = (re: RegExp) => (s: string) => (s.match(re) ?? []).length;
  const rules: PasswordRule[] = [];
  if (p.length) rules.push({ id: "length", label: msg("pwRuleLength", String(p.length)), ok: s => [...s].length >= p.length! });
  if (p.upperCase) rules.push({ id: "upper", label: msg("pwRuleUpper", String(p.upperCase)), ok: s => count(/\p{Lu}/gu)(s) >= p.upperCase! });
  if (p.lowerCase) rules.push({ id: "lower", label: msg("pwRuleLower", String(p.lowerCase)), ok: s => count(/\p{Ll}/gu)(s) >= p.lowerCase! });
  if (p.digits) rules.push({ id: "digit", label: msg("pwRuleDigit", String(p.digits)), ok: s => count(/\d/g)(s) >= p.digits! });
  if (p.specialChars) rules.push({ id: "special", label: msg("pwRuleSpecial", String(p.specialChars)), ok: s => count(/[^\p{L}\d]/gu)(s) >= p.specialChars! });
  if (p.notEmail || p.notUsername) {
    rules.push({ id: "notEmail", label: msg("pwRuleNotEmail"), ok: (s, email) => !email || s.toLowerCase() !== email.trim().toLowerCase() });
  }
  return rules;
}

/** "Ada Lovelace King" -> firstName "Ada", lastName "Lovelace King". One word -> lastName "". */
export function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  return { firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") };
}
