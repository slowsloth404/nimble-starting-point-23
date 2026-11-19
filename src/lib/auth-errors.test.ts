import { describe, expect, it } from "vitest";
import { friendlyAuthError, USERNAME_RE } from "./auth-errors";

describe("friendlyAuthError", () => {
  it("explains an unconfirmed email", () => {
    expect(friendlyAuthError("Email not confirmed")).toMatch(/confirm your email/);
  });
  it("explains wrong credentials", () => {
    expect(friendlyAuthError("Invalid login credentials")).toMatch(/Wrong email or password/);
  });
});

describe("USERNAME_RE", () => {
  it("accepts 3-20 letters, numbers or underscore", () => {
    expect(USERNAME_RE.test("zaif_123")).toBe(true);
  });
  it("rejects spaces and too-short names", () => {
    expect(USERNAME_RE.test("ab")).toBe(false);
    expect(USERNAME_RE.test("zaif kan")).toBe(false);
  });
});
