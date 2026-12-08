/**
 * Photo helpers. Photos live in a PRIVATE storage bucket, so we show them
 * through short-lived signed links. Demo photos ("/demo/...") are plain files.
 */
import { useQuery } from "@tanstack/react-query";
import { validatePhoto } from "./validation";
import { supabase } from "@/integrations/supabase/client";

const BUCKET = "report-photos";

/** Shrinks a photo to max 1280px so uploads are fast on mobile data. */
async function downscale(file: File, maxSize = 1280): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not process photo"))), "image/jpeg", 0.82),
  );
}

/** Uploads a photo into the user's own folder and returns its storage path. */
export async function uploadPhoto(userId: string, file: File, prefix = "report"): Promise<string> {
  validatePhoto(file);
  let blob: Blob = file;
  try {
    blob = await downscale(file);
  } catch {
    // If the browser can't resize (rare), upload the original.
  }
  const extension = blob === file ? (file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg") : "jpg";
  const path = `${userId}/${prefix}-${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || file.type });
  if (error) throw new Error(`Photo upload failed: ${error.message}`);
  return path;
}

function isDirectUrl(path: string) {
  return path.startsWith("/") || path.startsWith("http");
}

/** Returns a displayable URL for a stored photo path. */
export function usePhotoUrl(path: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: ["photo-url", path],
    enabled: enabled && !!path,
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      if (!path) return null;
      if (isDirectUrl(path)) return path;
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60 * 60);
      if (error) throw error;
      return data.signedUrl;
    },
  });
}

/** Best-effort cleanup when saving a report fails after the upload. */
export async function removeUnattachedPhoto(path: string) {
  await supabase.storage.from(BUCKET).remove([path]);
}
