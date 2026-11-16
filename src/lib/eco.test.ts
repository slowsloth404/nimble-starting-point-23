import { describe, expect, it } from "vitest";
import { distanceMeters, isOverdue, isUrgentCategory, levelFor, nearestWard, statusTone } from "./eco";

describe("levels", () => {
  it("0-49 points is Spotter", () => {
    expect(levelFor(0).name).toBe("Spotter");
    expect(levelFor(49).name).toBe("Spotter");
  });
  it("50-199 points is Cleaner", () => {
    expect(levelFor(50).name).toBe("Cleaner");
    expect(levelFor(199).name).toBe("Cleaner");
  });
  it("200-499 points is Guardian", () => {
    expect(levelFor(200).name).toBe("Guardian");
    expect(levelFor(499).name).toBe("Guardian");
  });
  it("500+ points is Eco Champion", () => {
    expect(levelFor(500).name).toBe("Eco Champion");
    expect(levelFor(5000).next).toBeNull();
  });
});

describe("overdue rule", () => {
  const now = new Date("2026-11-16T12:00:00Z");
  it("open report with no action for more than 3 days is overdue", () => {
    expect(isOverdue({ status: "sent", last_action_at: "2026-11-13T11:00:00Z" }, now)).toBe(true);
  });
  it("open report acted on 2 days ago is not overdue", () => {
    expect(isOverdue({ status: "in_progress", last_action_at: "2026-11-14T12:00:00Z" }, now)).toBe(false);
  });
  it("cleaned report is never overdue", () => {
    expect(isOverdue({ status: "cleaned", last_action_at: "2026-11-01T12:00:00Z" }, now)).toBe(false);
  });
});

describe("hazard priority", () => {
  it("medical/hazardous and burning are urgent", () => {
    expect(isUrgentCategory("medical_hazardous")).toBe(true);
    expect(isUrgentCategory("burning")).toBe(true);
    expect(isUrgentCategory("plastic")).toBe(false);
  });
});

describe("pin colours", () => {
  it("reported is red, in progress is orange, cleaned is green", () => {
    expect(statusTone("sent")).toBe("reported");
    expect(statusTone("in_progress")).toBe("progress");
    expect(statusTone("cleaned")).toBe("cleaned");
    expect(statusTone("verified")).toBe("cleaned");
  });
});

describe("geography", () => {
  it("a point ~45 m away is inside the 50 m verification radius", () => {
    // 0.0004 degrees of latitude ≈ 44.5 m
    const d = distanceMeters(22.55, 88.35, 22.5504, 88.35);
    expect(d).toBeGreaterThan(40);
    expect(d).toBeLessThan(50);
  });
  it("a point ~100 m away is outside the 50 m radius", () => {
    expect(distanceMeters(22.55, 88.35, 22.5509, 88.35)).toBeGreaterThan(50);
  });
  it("assigns a report to the nearest ward", () => {
    const wards = [
      { name: "Salt Lake", center_lat: 22.58, center_lng: 88.415 },
      { name: "Central", center_lat: 22.553, center_lng: 88.355 },
      { name: "South", center_lat: 22.514, center_lng: 88.368 },
    ];
    expect(nearestWard(22.5165, 88.3655, wards)?.name).toBe("South");
    expect(nearestWard(22.585, 88.41, wards)?.name).toBe("Salt Lake");
  });
});
