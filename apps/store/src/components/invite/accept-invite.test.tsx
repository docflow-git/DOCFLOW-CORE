import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/account";
import type { InvitationPreview } from "@/lib/members";

vi.mock("@/lib/keycloak", () => ({ authFetch: vi.fn(), getKeycloak: vi.fn() }));
const selectOrg = vi.fn();
vi.mock("@/lib/orgs", () => ({ selectOrg: (o: unknown) => selectOrg(o) }));

const { AcceptInvite } = await import("./accept-invite");

const TOKEN = "k".repeat(43);
const preview = (o: Partial<InvitationPreview> = {}): InvitationPreview => ({
  organisation: { id: "org-1", name: "Acme LLC" }, invitedBy: { name: "Sara Owner" }, email: "ana@acme.test", role: "member",
  products: [{ code: "kyb", name: "DocFlow KYB" }], status: "pending", expiresAt: "2026-12-23T00:00:00Z", product: { code: "kyb", name: "DocFlow KYB" }, ...o,
});
const auth = (email?: string) => ({
  authenticated: !!email, tokenParsed: email ? { email } : undefined, login: vi.fn(), register: vi.fn(), logout: vi.fn(),
});

describe("/invite/accept", () => {
  beforeEach(() => {
    sessionStorage.setItem("docflow:invite-token", TOKEN);
    selectOrg.mockClear();
  });

  it("no token (opened without the link) -> 'not valid' with a link to My DocFlow; nothing is looked up", async () => {
    sessionStorage.clear();
    const lookup = vi.fn();
    render(<AcceptInvite auth={auth()} lookup={lookup} />);
    expect(await screen.findByText("This invitation link is not valid")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Go to My DocFlow" }).getAttribute("href")).toBe("/");
    expect(lookup).not.toHaveBeenCalled();
  });

  it("an unknown token (404) -> not valid", async () => {
    render(<AcceptInvite auth={auth()} lookup={vi.fn(async () => Promise.reject(new ApiError("x", 404, "INVITATION_NOT_FOUND")))} />);
    expect(await screen.findByText("This invitation link is not valid")).toBeTruthy();
  });

  it("expired -> clear message", async () => {
    render(<AcceptInvite auth={auth()} lookup={vi.fn(async () => preview({ status: "expired" }))} />);
    expect(await screen.findByText("This invitation has expired")).toBeTruthy();
  });

  it("revoked and already accepted -> their own messages", async () => {
    const { unmount } = render(<AcceptInvite auth={auth()} lookup={vi.fn(async () => preview({ status: "revoked" }))} />);
    expect(await screen.findByText("This invitation was cancelled")).toBeTruthy();
    unmount();
    render(<AcceptInvite auth={auth()} lookup={vi.fn(async () => preview({ status: "accepted" }))} />);
    expect(await screen.findByText("This invitation was already used")).toBeTruthy();
  });

  it("card: one sentence with inviter, organisation, product and product roles; 'Invitation for' kept; no Role field", async () => {
    render(<AcceptInvite auth={auth()} lookup={vi.fn(async () => preview({ productRoles: { kyb: ["maker", "checker_l2"] }, accountState: "active" }))} />);
    expect(await screen.findByRole("heading", { name: "Sara Owner invited you to join Acme LLC on DocFlow KYB as Maker and Checker L2" })).toBeTruthy();
    expect(screen.getByText("Invitation for")).toBeTruthy();
    expect(screen.getByText("ana@acme.test")).toBeTruthy();
    expect(screen.queryByText("Role")).toBeNull();
    expect(screen.queryByText("Member")).toBeNull();
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["Continue"]);
  });

  const here = () => `${window.location.origin}/invite/accept`;

  it("Continue, no account yet -> Keycloak registration with the invited email (locked by the theme), back to /invite/accept", async () => {
    const a = auth();
    const user = userEvent.setup();
    render(<AcceptInvite auth={a} lookup={vi.fn(async () => preview({ accountState: "none" }))} />);
    await user.click(await screen.findByRole("button", { name: "Continue" }));
    expect(a.register).toHaveBeenCalledWith({ redirectUri: here(), loginHint: "ana@acme.test" });
    expect(a.login).not.toHaveBeenCalled();
    expect(JSON.stringify(a.register.mock.calls)).not.toContain(TOKEN);
  });

  it("Continue, account with a password (or state unknown) -> Keycloak sign in with the invited email", async () => {
    for (const accountState of ["active", null] as const) {
      const a = auth();
      const user = userEvent.setup();
      const { unmount } = render(<AcceptInvite auth={a} lookup={vi.fn(async () => preview({ accountState }))} />);
      await user.click(await screen.findByRole("button", { name: "Continue" }));
      expect(a.login).toHaveBeenCalledWith({ redirectUri: here(), loginHint: "ana@acme.test" });
      expect(a.register).not.toHaveBeenCalled();
      unmount();
    }
  });

  it("Continue, account without a password -> set-password email, message; the next Continue signs in", async () => {
    const a = auth();
    const user = userEvent.setup();
    const sendSetPassword = vi.fn(async () => undefined);
    render(<AcceptInvite auth={a} lookup={vi.fn(async () => preview({ accountState: "no_password" }))} sendSetPassword={sendSetPassword} />);
    await user.click(await screen.findByRole("button", { name: "Continue" }));
    expect(sendSetPassword).toHaveBeenCalledWith(TOKEN);
    expect((await screen.findByRole("status")).textContent).toContain("We sent you an email to set your password");
    expect(a.login).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(sendSetPassword).toHaveBeenCalledTimes(1);
    expect(a.login).toHaveBeenCalledWith({ redirectUri: here(), loginHint: "ana@acme.test" });
  });

  it("set-password refused because the state changed meanwhile -> goes the right way instead", async () => {
    const a = auth();
    const user = userEvent.setup();
    render(<AcceptInvite auth={a} lookup={vi.fn(async () => preview({ accountState: "no_password" }))}
      sendSetPassword={vi.fn(async () => Promise.reject(new ApiError("x", 409, "ACCOUNT_HAS_PASSWORD")))} />);
    await user.click(await screen.findByRole("button", { name: "Continue" }));
    expect(a.login).toHaveBeenCalledWith({ redirectUri: here(), loginHint: "ana@acme.test" });
  });

  it("signed in with another email -> explains which email, offers sign out (and comes back here); no accept button", async () => {
    const a = auth("mallory@acme.test");
    const user = userEvent.setup();
    const accept = vi.fn();
    render(<AcceptInvite auth={a} lookup={vi.fn(async () => preview())} accept={accept} />);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("sent to ana@acme.test");
    expect(alert.textContent).toContain("signed in as mallory@acme.test");
    expect(screen.queryByRole("button", { name: /Join/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Sign out and use ana@acme.test" }));
    expect(a.logout).toHaveBeenCalledWith({ redirectUri: `${window.location.origin}/invite/accept` });
    expect(accept).not.toHaveBeenCalled();
  });

  it("signed in with the invited email (back from sign-in or sign-up): accepts at once, no click, and goes to the product", async () => {
    const accept = vi.fn(async () => ({
      organisation: { id: "org-1", name: "Acme LLC" }, role: "member" as const, status: "active" as const, products: ["kyb"],
      product: { code: "kyb", name: "DocFlow KYB", appUrl: "https://kyb.docflow.test" },
    }));
    const goTo = vi.fn();
    render(<AcceptInvite auth={auth("Ana@Acme.test")} lookup={vi.fn(async () => preview())} accept={accept} goTo={goTo} />);
    await vi.waitFor(() => expect(goTo).toHaveBeenCalled());
    expect(accept).toHaveBeenCalledTimes(1);
    expect(accept).toHaveBeenCalledWith(TOKEN);
    expect(sessionStorage.getItem("docflow:invite-token")).toBeNull();
    expect(window.location.href).not.toContain(TOKEN);
    expect(selectOrg).toHaveBeenCalledWith({ id: "org-1", name: "Acme LLC" });
    expect(goTo).toHaveBeenCalledWith("https://kyb.docflow.test");
  });

  it("an old invitation without a product (sent from My DocFlow) goes to My DocFlow after accepting", async () => {
    const accept = vi.fn(async () => ({ organisation: { id: "org-1", name: "Acme LLC" }, role: "member" as const, status: "active" as const, products: ["kyb"], product: null }));
    const goTo = vi.fn();
    render(<AcceptInvite auth={auth("ana@acme.test")} lookup={vi.fn(async () => preview({ product: null }))} accept={accept} goTo={goTo} />);
    await vi.waitFor(() => expect(goTo).toHaveBeenCalledWith("/"));
  });

  it("accept refused because it expired meanwhile (410) -> expired message", async () => {
    render(<AcceptInvite auth={auth("ana@acme.test")} lookup={vi.fn(async () => preview())} accept={vi.fn(async () => Promise.reject(new ApiError("x", 410, "INVITATION_EXPIRED")))} />);
    expect(await screen.findByText("This invitation has expired")).toBeTruthy();
  });

  it("no seat left any more (409) -> the automatic try stops with a plain message; Join tries again by hand", async () => {
    const user = userEvent.setup();
    const accept = vi.fn(async () => Promise.reject(new ApiError("x", 409, "SEAT_LIMIT", { product: "kyb", limit: 3, used: 3 })));
    render(<AcceptInvite auth={auth("ana@acme.test")} lookup={vi.fn(async () => preview())} accept={accept} />);
    expect((await screen.findByRole("alert")).textContent).toContain("No seats left for kyb");
    expect(accept).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem("docflow:invite-token")).toBe(TOKEN);
    await user.click(screen.getByRole("button", { name: "Join Acme LLC" }));
    expect(accept).toHaveBeenCalledTimes(2);
  });
});
