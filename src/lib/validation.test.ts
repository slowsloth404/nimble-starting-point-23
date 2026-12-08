import { describe, expect, it } from "vitest";
import { loginDestination, isRecoveryLink, reportSchema, validatePhoto } from "./validation";
import { CITY_CENTER, statusTone } from "./eco";

describe("prototype workflow rules", () => {
  it("takes citizens to their own reports", () => expect(loginDestination(["citizen"])).toBe("/profile"));
  it("takes municipality staff to the staff dashboard", () => expect(loginDestination(["citizen", "official"])).toBe("/dashboard"));
  it("takes administrators to admin, even if also staff", () => expect(loginDestination(["official", "admin"])).toBe("/admin"));
  it("does not treat a normal sign-in link as password recovery", () => {
    expect(isRecoveryLink("#type=signup")).toBe(false);
    expect(isRecoveryLink("#type=recovery&access_token=test")).toBe(true);
    expect(isRecoveryLink("")).toBe(false);
  });
  it("uses Bhatkal as the default map centre", () => expect(CITY_CENTER).toEqual([13.985, 74.556]));
  it("groups unresolved, ongoing and cleaned statuses correctly", () => {
    expect(statusTone("reported")).toBe("reported");
    expect(statusTone("sent")).toBe("reported");
    expect(statusTone("in_progress")).toBe("progress");
    expect(statusTone("cleaned")).toBe("cleaned");
  });
  it("rejects invalid locations and oversized report notes", () => {
    const valid = { lat: 13.985, lng: 74.556, category: "plastic", note: "Near the market" };
    expect(reportSchema.safeParse(valid).success).toBe(true);
    expect(reportSchema.safeParse({ ...valid, lat: 91 }).success).toBe(false);
    expect(reportSchema.safeParse({ ...valid, lng: NaN }).success).toBe(false);
    expect(reportSchema.safeParse({ ...valid, note: "x".repeat(301) }).success).toBe(false);
  });
  it("rejects non-image and oversized uploads", () => {
    expect(() => validatePhoto({ type: "text/html", size: 10 })).toThrow();
    expect(() => validatePhoto({ type: "image/jpeg", size: 9 * 1024 * 1024 })).toThrow();
    expect(() => validatePhoto({ type: "image/jpeg", size: 1024 })).not.toThrow();
  });
});