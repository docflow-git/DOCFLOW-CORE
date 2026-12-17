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

  it("shows the organisation, inviter, role and products; signed out -> sign in or register with the invited email, back to /invite/accept", async () => {
    const a = auth();
    const user = userEvent.setup();
    render(<AcceptInvite auth={a} lookup={vi.fn(async () => preview())} />);
    expect(await screen.findByText("Acme LLC")).toBeTruthy();
    expect(screen.getByText("Sara Owner invited you to join")).toBeTruthy();
    expect(screen.getByText("Member")).toBeTruthy();
    expect(screen.getByText("on DocFlow KYB")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Sign in to accept" }));
    expect(a.login).toHaveBeenCalledWith({ redirectUri: `${window.location.origin}/invite/accept`, loginHint: "ana@acme.test" });
    await user.click(screen.getByRole("button", { name: "Create an account" }));
    expect(a.register).toHaveBeenCalledWith({ redirectUri: `${window.location.origin}/invite/accept`, loginHint: "ana@acme.test" });
    expect(JSON.stringify(a.login.mock.calls)).not.toContain(TOKEN);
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

  it("success: accepts with the token, removes it from storage, and sends the person to the product the invitation came from", async () => {
    const accept = vi.fn(async () => ({
      organisation: { id: "org-1", name: "Acme LLC" }, role: "member" as const, status: "active" as const, products: ["kyb"],
      product: { code: "kyb", name: "DocFlow KYB", appUrl: "https://kyb.docflow.test" },
    }));
    const goTo = vi.fn();
    const user = userEvent.setup();
    render(<AcceptInvite auth={auth("Ana@Acme.test")} lookup={vi.fn(async () => preview())} accept={accept} goTo={goTo} />);
    await user.click(await screen.findByRole("button", { name: "Join Acme LLC" }));
    expect(accept).toHaveBeenCalledWith(TOKEN);
    expect(sessionStorage.getItem("docflow:invite-token")).toBeNull();
    expect(window.location.href).not.toContain(TOKEN);
    expect(selectOrg).toHaveBeenCalledWith({ id: "org-1", name: "Acme LLC" });
    expect(goTo).toHaveBeenCalledWith("https://kyb.docflow.test");
  });

  it("an old invitation without a product (sent from My DocFlow) goes to My DocFlow after accepting", async () => {
    const accept = vi.fn(async () => ({ organisation: { id: "org-1", name: "Acme LLC" }, role: "member" as const, status: "active" as const, products: ["kyb"], product: null }));
    const goTo = vi.fn();
    const user = userEvent.setup();
    render(<AcceptInvite auth={auth("ana@acme.test")} lookup={vi.fn(async () => preview({ product: null }))} accept={accept} goTo={goTo} />);
    await user.click(await screen.findByRole("button", { name: "Join Acme LLC" }));
    expect(goTo).toHaveBeenCalledWith("/");
  });

  it("accept refused because it expired meanwhile (410) -> expired message", async () => {
    const user = userEvent.setup();
    render(<AcceptInvite auth={auth("ana@acme.test")} lookup={vi.fn(async () => preview())} accept={vi.fn(async () => Promise.reject(new ApiError("x", 410, "INVITATION_EXPIRED")))} />);
    await user.click(await screen.findByRole("button", { name: "Join Acme LLC" }));
    expect(await screen.findByText("This invitation has expired")).toBeTruthy();
  });

  it("no seat left any more (409) -> plain message, can try again later", async () => {
    const user = userEvent.setup();
    render(<AcceptInvite auth={auth("ana@acme.test")} lookup={vi.fn(async () => preview())}
      accept={vi.fn(async () => Promise.reject(new ApiError("x", 409, "SEAT_LIMIT", { product: "kyb", limit: 3, used: 3 })))} />);
    await user.click(await screen.findByRole("button", { name: "Join Acme LLC" }));
    expect((await screen.findByRole("alert")).textContent).toContain("No seats left for kyb");
    expect(sessionStorage.getItem("docflow:invite-token")).toBe(TOKEN);
  });
});
