import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address.").max(254);
export const usernameSchema = z.string().regex(/^[A-Za-z0-9_]{3,20}$/, "Username: 3–20 letters, numbers or _ (no spaces)");
export const passwordSchema = z.string().min(8, "Password must be at least 8 characters.").max(128, "Password is too long.");
export const reportSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  category: z.enum(["plastic", "organic", "e_waste", "construction", "water_body", "burning", "medical_hazardous", "stagnant_water"]),
  note: z.string().trim().max(300, "Notes must be 300 characters or fewer."),
});

export function validatePhoto(file: Pick<File, "type" | "size">) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Choose a JPG, PNG or WebP photo.");
  if (file.size === 0 || file.size > 8 * 1024 * 1024) throw new Error("Choose a photo smaller than 8 MB.");
}

export function loginDestination(roles: readonly string[]): "/admin" | "/dashboard" | "/profile" {
  if (roles.includes("admin")) return "/admin";
  if (roles.includes("official")) return "/dashboard";
  return "/profile";
}

export function isRecoveryLink(hash: string) {
  return new URLSearchParams(hash.replace(/^#/, "")).get("type") === "recovery";
}