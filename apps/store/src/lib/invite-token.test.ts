import { describe, expect, it } from "vitest";
import { captureInviteToken, clearInviteToken, readInviteToken } from "./invite-token";

const TOKEN = "A".repeat(20) + "b_c-" + "9".repeat(19); // 43 base64url characters

describe("invitation token from the link's #fragment", () => {
  it("moves #token= into sessionStorage and removes it from the address bar and history entry", () => {
    window.history.pushState(null, "", `/invite/accept#token=${TOKEN}`);
    expect(captureInviteToken()).toBe(true);
    expect(readInviteToken()).toBe(TOKEN);
    expect(window.location.hash).toBe("");
    expect(window.location.href).not.toContain(TOKEN);
    expect(window.location.pathname).toBe("/invite/accept");
  });

  it("a malformed token is removed from the address bar too, but not kept", () => {
    window.history.pushState(null, "", "/invite/accept#token=not-a-token");
    expect(captureInviteToken()).toBe(false);
    expect(readInviteToken()).toBeNull();
    expect(window.location.hash).toBe("");
  });

  it("leaves any other fragment alone (Keycloak's #state=...&code=... after sign-in)", () => {
    window.history.pushState(null, "", "/invite/accept#state=abc&code=xyz");
    expect(captureInviteToken()).toBe(false);
    expect(window.location.hash).toBe("#state=abc&code=xyz");
  });

  it("clearInviteToken removes it from sessionStorage", () => {
    sessionStorage.setItem("docflow:invite-token", TOKEN);
    clearInviteToken();
    expect(readInviteToken()).toBeNull();
  });
});
