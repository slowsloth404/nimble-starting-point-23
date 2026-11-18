/**
 * EcoMap shared rules and labels.
 * The database enforces the same rules (see the migrations); this file mirrors them
 * so the app can show friendly messages before the server says no.
 */
import type { Database } from "@/integrations/supabase/types";

export type ReportStatus = Database["public"]["Enums"]["report_status"];
export type ReportCategory = Database["public"]["Enums"]["report_category"];
export type AppRole = Database["public"]["Enums"]["app_role"];

// ---------- Points & anti-cheat (must match the database triggers) ----------
export const POINTS = { report: 5, verify: 10, volunteer: 15, event: 3 } as const;
export const MAX_REPORTS_PER_DAY = 10;
export const MIN_REPORT_AGE_MINUTES = 10; // no cleanup points before this
export const VERIFY_RADIUS_M = 50;
export const OVERDUE_DAYS = 3;

// ---------- Categories ----------
export const CATEGORIES: { value: ReportCategory; label: string; emoji: string; urgent?: boolean }[] = [
  { value: "plastic", label: "Plastic", emoji: "🧴" },
  { value: "organic", label: "Organic", emoji: "🍂" },
  { value: "e_waste", label: "E-waste", emoji: "🔌" },
  { value: "construction", label: "Construction", emoji: "🧱" },
  { value: "water_body", label: "Water-body waste", emoji: "🌊" },
  { value: "burning", label: "Burning / air", emoji: "🔥", urgent: true },
  { value: "medical_hazardous", label: "Medical / hazardous", emoji: "☣️", urgent: true },
  { value: "stagnant_water", label: "Stagnant water", emoji: "🦟" },
];

export function categoryInfo(value: ReportCategory) {
  return CATEGORIES.find((c) => c.value === value) ?? CATEGORIES[0]!;
}

export function isUrgentCategory(value: ReportCategory) {
  return value === "medical_hazardous" || value === "burning";
}

// ---------- Statuses ----------
export const STATUS_FLOW: ReportStatus[] = [
  "reported",
  "sent",
  "acknowledged",
  "in_progress",
  "cleaned",
  "verified",
];

export const STATUS_LABEL: Record<ReportStatus, string> = {
  reported: "Reported",
  sent: "Sent to municipality",
  acknowledged: "Acknowledged",
  in_progress: "In progress",
  cleaned: "Cleaned",
  verified: "Verified by citizen",
};

/** Colour group for a status: red = reported, orange = in progress, green = cleaned. */
export type StatusTone = "reported" | "progress" | "cleaned";
export function statusTone(status: ReportStatus): StatusTone {
  if (status === "cleaned" || status === "verified") return "cleaned";
  if (status === "acknowledged" || status === "in_progress") return "progress";
  return "reported";
}

export function isOpen(status: ReportStatus) {
  return status !== "cleaned" && status !== "verified";
}

/** OVERDUE = still open and nobody acted on it for 3+ days. */
export function isOverdue(
  report: { status: ReportStatus; last_action_at: string },
  now: Date = new Date(),
) {
  if (!isOpen(report.status)) return false;
  const ageMs = now.getTime() - new Date(report.last_action_at).getTime();
  return ageMs > OVERDUE_DAYS * 24 * 60 * 60 * 1000;
}

// ---------- Levels ----------
export const LEVELS = [
  { name: "Spotter", min: 0 },
  { name: "Cleaner", min: 50 },
  { name: "Guardian", min: 200 },
  { name: "Eco Champion", min: 500 },
] as const;

export function levelFor(points: number) {
  let index = 0;
  LEVELS.forEach((lvl, i) => {
    if (points >= lvl.min) index = i;
  });
  const current = LEVELS[index] ?? LEVELS[0];
  const next = LEVELS[index + 1];
  const progress = next ? (points - current.min) / (next.min - current.min) : 1;
  return { name: current.name, next: next?.name ?? null, nextAt: next?.min ?? null, progress };
}

// ---------- Geography ----------
/** Distance in metres between two GPS points (haversine formula). */
export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function nearestWard<T extends { center_lat: number; center_lng: number }>(
  lat: number,
  lng: number,
  wards: T[],
): T | null {
  let best: T | null = null;
  let bestDist = Infinity;
  for (const w of wards) {
    const d = distanceMeters(lat, lng, w.center_lat, w.center_lng);
    if (d < bestDist) {
      bestDist = d;
      best = w;
    }
  }
  return best;
}

/** Centre of the demo city (Bhatkal) for the map. */
export const CITY_CENTER: [number, number] = [13.985, 74.556];
export const CITY_NAME = "Bhatkal";

// ---------- Formatting ----------
export function timeAgo(iso: string, now: Date = new Date()) {
  const s = Math.max(0, (now.getTime() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  const m = s / 60;
  if (m < 60) return `${Math.floor(m)} min ago`;
  const h = m / 60;
  if (h < 24) return `${Math.floor(h)} h ago`;
  const d = h / 24;
  return `${Math.floor(d)} day${Math.floor(d) === 1 ? "" : "s"} ago`;
}

export function formatHours(hours: number | null | undefined) {
  if (hours == null) return "—";
  if (hours < 1) return `${Math.round(hours * 60)} min`;
  if (hours < 48) return `${hours.toFixed(1)} h`;
  return `${(hours / 24).toFixed(1)} days`;
}
