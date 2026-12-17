import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const TOKEN = "T".repeat(43);
const seen: { hash: string; stored: string | null; opts: unknown }[] = [];

vi.mock("next/navigation", () => ({ usePathname: () => window.location.pathname }));
vi.mock("@/lib/keycloak", () => ({
  initAuth: vi.fn(async (opts: unknown) => {
    // What Keycloak would see when it starts (and build its redirect_uri from).
    seen.push({ hash: window.location.hash, stored: sessionStorage.getItem("docflow:invite-token"), opts });
    return false;
  }),
}));
vi.mock("@/lib/orgs", () => ({ loadOrganisations: vi.fn(async () => []) }));

const { AuthGate } = await import("./auth-gate");

describe("AuthGate on /invite/accept", () => {
  beforeEach(() => { seen.length = 0; });

  it("moves the token out of the URL BEFORE Keycloak starts, and only checks for a session (no forced login)", async () => {
    window.history.pushState(null, "", `/invite/accept#token=${TOKEN}`);
    render(<AuthGate><p>invite page</p></AuthGate>);
    expect(await screen.findByText("invite page")).toBeTruthy();
    expect(seen).toEqual([{ hash: "", stored: TOKEN, opts: { checkOnly: true } }]);
    expect(window.location.href).not.toContain(TOKEN);
  });
});
