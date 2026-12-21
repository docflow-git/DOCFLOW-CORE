import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const TOKEN = "T".repeat(43);
const seen: { hash: string; stored: string | null; opts: unknown }[] = [];

vi.mock("next/navigation", () => ({ usePathname: () => window.location.pathname }));
// Static image imports carry no width/height under Vitest; a plain <img> is enough here.
vi.mock("next/image", () => ({ default: ({ alt }: { alt: string }) => <img alt={alt} /> }));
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

describe("AuthGate for a signed-in user with no organisation", () => {
  it("sends them to register their company instead of the website", async () => {
    const { initAuth } = await import("@/lib/keycloak");
    vi.mocked(initAuth).mockResolvedValueOnce(true);
    const replace = vi.fn();
    const original = window.location;
    window.history.pushState(null, "", "/");
    Object.defineProperty(window, "location", { configurable: true, value: { ...original, pathname: "/", replace } });
    try {
      render(<AuthGate><p>dashboard</p></AuthGate>);
      await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/organisations/new"));
      expect(screen.queryByText("dashboard")).toBeNull();
    } finally {
      Object.defineProperty(window, "location", { configurable: true, value: original });
    }
  });
});
