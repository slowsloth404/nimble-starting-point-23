import { createFileRoute, Link, useNavigate, ClientOnly } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { MapPin, LocateFixed } from "lucide-react";
import { reportSchema, validatePhoto } from "@/lib/validation";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth-context";
import { wardsQuery } from "@/lib/queries";
import { uploadPhoto, removeUnattachedPhoto } from "@/lib/photos";
import { getCurrentPosition, type GeoFix } from "@/lib/geo";
import { CATEGORIES, isUrgentCategory, nearestWard, type ReportCategory } from "@/lib/eco";

const LocationPicker = lazy(() => import("@/components/LocationPickerMap"));

export const Route = createFileRoute("/report")({
  head: () => ({ meta: [{ title: "Report waste — EcoMap" }, { name: "description", content: "Photo, location and category — report waste in under a minute." }, { property: "og:title", content: "Report waste — EcoMap" }, { property: "og:description", content: "Report waste in your ward." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ReportPage,
});

function ReportPage() {
  const { userId, loading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const wards = useQuery(wardsQuery);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [geo, setGeo] = useState<GeoFix | null>(null);
  const [cat, setCat] = useState<ReportCategory | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [manual, setManual] = useState(false);
  const [locationError, setLocationError] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  if (loading) return <p className="p-6 text-sm text-muted-foreground">Loading…</p>;
  if (!userId) return <div className="p-6 text-center"><p className="mb-3">Sign in to report waste.</p><Button asChild><Link to="/auth">Sign in</Link></Button></div>;

  async function locate() {
    setLocating(true); setLocationError("");
    try { setGeo(await getCurrentPosition()); setManual(false); }
    catch (e) { setLocationError((e as Error).message); setManual(true); }
    finally { setLocating(false); }
  }

  async function submit() {
    if (busy) return;
    if (!file || !geo || !cat || !userId) { toast.error("Add a photo, location and category first."); return; }
    const parsed = reportSchema.safeParse({ lat: geo.lat, lng: geo.lng, category: cat, note });
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Check your report details."); return; }
    setBusy(true);
    let path: string | null = null;
    try {
      path = await uploadPhoto(userId, file);
      const ward = nearestWard(geo.lat, geo.lng, wards.data ?? []);
      const { data, error } = await supabase.from("reports").insert({ user_id: userId, photo_url: path, lat: geo.lat, lng: geo.lng, category: cat, note: parsed.data.note || null, ward_id: ward?.id ?? null }).select("id, ticket_id").single();
      if (error) throw error;
      toast.success(`Reported! Ticket ${data.ticket_id} sent to ${ward?.name ?? "the ward office"} (demo).`);
      qc.invalidateQueries();
      navigate({ to: "/reports/$id", params: { id: data.id } });
    } catch (e) {
      if (path) await removeUnattachedPhoto(path);
      toast.error((e as Error).message);
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-5 p-4">
      <h1 className="font-display text-2xl font-bold">Report waste</h1>
      <section>
        <h2 className="mb-1 text-sm font-semibold">1. Photo</h2>
        <label className="flex aspect-video cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-border bg-muted">
          {preview ? <img src={preview} alt="Your photo" className="h-full w-full object-cover" /> : <span className="text-sm text-muted-foreground">📷 Tap to take or choose a photo</span>}
          <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { try { validatePhoto(f); setFile(f); setPreview(URL.createObjectURL(f)); } catch (error) { toast.error((error as Error).message); e.target.value = ""; } } }} />
        </label>
        <p className="mt-1 text-xs text-muted-foreground">Please don't include people's faces or number plates.</p>
      </section>
      <section>
        <h2 className="mb-1 text-sm font-semibold">2. Location</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={locating || busy} onClick={locate}><LocateFixed className="h-4 w-4" />{locating ? "Locating…" : "Use my location"}</Button>
          <Button variant="outline" disabled={busy} onClick={() => { setManual(!manual); setLocationError(""); }}><MapPin className="h-4 w-4" />Choose on map</Button>
        </div>
        {locationError && <p role="alert" className="mt-2 text-sm text-destructive">{locationError}</p>}
        {manual && <div className="mt-3"><ClientOnly fallback={<div className="h-64 animate-pulse bg-muted" />}><Suspense fallback={<div className="h-64 animate-pulse bg-muted" />}><LocationPicker value={geo} onChange={setGeo} /></Suspense></ClientOnly></div>}
        {geo && <p className="mt-2 text-sm">📍 {geo.lat.toFixed(5)}, {geo.lng.toFixed(5)}{geo.accuracy > 0 ? ` (±${Math.round(geo.accuracy)} m)` : " · Manually selected"}</p>}
      </section>
      <section>
        <h2 className="mb-1 text-sm font-semibold">3. What is it?</h2>
        <div className="grid grid-cols-2 gap-2">
          {CATEGORIES.map((c) => (
            <Button key={c.value} type="button" variant="outline" aria-pressed={cat === c.value} disabled={busy} onClick={() => setCat(c.value)} className={`h-auto min-h-12 justify-start whitespace-normal rounded-lg border p-2 text-left text-sm ${cat === c.value ? "border-primary bg-accent" : "border-border bg-card"}`}>{c.emoji} {c.label}</Button>
          ))}
        </div>
        {cat && isUrgentCategory(cat) && <p className="mt-2 text-xs font-semibold text-destructive">This will be marked URGENT.</p>}
      </section>
      <Textarea placeholder="Optional note (landmark, size…)" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
      <Button className="w-full" size="lg" disabled={!file || !geo || !cat || busy} onClick={submit}>{busy ? "Sending…" : "Submit report (+5 pts)"}</Button>
    </div>
  );
}
