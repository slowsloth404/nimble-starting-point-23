import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { DemoTag, StatusPill } from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";
import { usePhotoUrl, uploadPhoto, removeUnattachedPhoto } from "@/lib/photos";
import { getCurrentPosition } from "@/lib/geo";
import { categoryInfo, distanceMeters, isOverdue, STATUS_FLOW, STATUS_LABEL, statusTone, timeAgo, VERIFY_RADIUS_M, type ReportStatus } from "@/lib/eco";

export const Route = createFileRoute("/reports/$id")({
  head: () => ({ meta: [{ title: "Report details — EcoMap" }, { name: "description", content: "Status timeline and clean-up proof for this waste report." }, { property: "og:title", content: "Report details — EcoMap" }, { property: "og:description", content: "Track this waste report." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ReportDetail,
});

function Photo({ path, alt, canView = true }: { path: string; alt: string; canView?: boolean }) {
  const url = usePhotoUrl(path, canView);
  if (!canView) return <div className="flex aspect-video w-full items-center justify-center rounded-xl bg-muted p-4 text-center text-sm text-muted-foreground">This photo is private to the reporter and staff.</div>;
  if (url.isError) return <div className="flex aspect-video w-full items-center justify-center rounded-xl bg-muted p-4 text-center text-sm text-muted-foreground">Photo unavailable.</div>;
  return url.data ? <img src={url.data} alt={alt} className="aspect-video w-full rounded-xl object-cover" /> : <div className="aspect-video w-full animate-pulse rounded-xl bg-muted" />;
}

function ReportDetail() {
  const { id } = Route.useParams();
  const { userId, isStaff } = useAuth();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const q = useQuery({
    queryKey: ["report", id, userId ?? "anonymous"],
    refetchInterval: 10000,
    queryFn: async () => {
      const verificationRequest = userId
        ? supabase.from("verifications").select("*").eq("report_id", id).order("created_at")
        : Promise.resolve({ data: [], error: null });
      const [r, h, v, evidence] = await Promise.all([
        supabase.from("reports").select("*, wards(name)").eq("id", id).single(),
        supabase.from("status_history").select("*").eq("report_id", id).order("changed_at"),
        verificationRequest,
        userId ? supabase.from("cleanup_evidence").select("id, photo_path, created_at").eq("report_id", id).order("created_at") : Promise.resolve({ data: [], error: null }),
      ]);
      if (r.error) throw r.error;
      if (h.error) throw h.error;
      if (v.error) throw v.error;
      if (evidence.error) throw evidence.error;
      return { report: r.data, history: h.data ?? [], verifications: v.data ?? [], evidence: evidence.data ?? [] };
    },
  });
  if (q.isLoading) return <p className="p-6 text-sm text-muted-foreground">Loading…</p>;
  if (!q.data) return <p className="p-6">Report not found. <Link to="/map" className="text-primary">Back to map</Link></p>;
  const { report: r, history, verifications, evidence } = q.data;
  const cat = categoryInfo(r.category);
  const refresh = () => { qc.invalidateQueries(); };

  async function setStatus(s: ReportStatus) {
    setBusy(true);
    const { error } = await supabase.from("reports").update({ status: s }).eq("id", id);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`Marked ${STATUS_LABEL[s]}`);
    refresh();
  }

  async function verify(file: File) {
    if (!userId || busy) return;
    setBusy(true);
    let path: string | null = null;
    try {
      const pos = await getCurrentPosition();
      const d = distanceMeters(pos.lat, pos.lng, r.lat, r.lng);
      if (d > VERIFY_RADIUS_M) throw new Error(`You are ${Math.round(d)} m away. Stand within ${VERIFY_RADIUS_M} m of the spot.`);
      path = await uploadPhoto(userId, file, "after");
      const { error } = await supabase.from("verifications").insert({ report_id: id, user_id: userId, after_photo_url: path, lat: pos.lat, lng: pos.lng, kind: r.user_id === userId ? "reporter" : "volunteer" });
      if (error) throw error;
      toast.success("Thanks! Your after-photo was recorded. Points depend on the report age.");
      refresh();
    } catch (e) { if (path) await removeUnattachedPhoto(path); toast.error((e as Error).message); } finally { setBusy(false); }
  }

  async function recordCleanup(file: File) {
    if (!userId || !isStaff || busy) return;
    setBusy(true);
    let path: string | null = null;
    try {
      path = await uploadPhoto(userId, file, "municipality-after");
      const { error } = await supabase.rpc("complete_municipality_cleanup", { p_report: id, p_photo: path });
      if (error) throw error;
      toast.success("Cleanup photo saved — report marked Cleaned.");
      refresh();
    } catch (error) { if (path) await removeUnattachedPhoto(path); toast.error((error as Error).message); }
    finally { setBusy(false); }
  }

  const nextStatus = STATUS_FLOW[STATUS_FLOW.indexOf(r.status) + 1];
  return (
    <div className="space-y-4 p-4">
      <Photo
        path={r.photo_url}
        alt={`${cat.label} waste`}
        canView={r.photo_url.startsWith("/") || r.photo_url.startsWith("http") || r.user_id === userId || isStaff}
      />
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="font-display text-xl font-bold">{cat.emoji} {cat.label}</h1>
        <StatusPill tone={statusTone(r.status)}>{STATUS_LABEL[r.status]}</StatusPill>
        {r.priority === "urgent" && <span className="text-xs font-bold text-destructive">URGENT</span>}
        {isOverdue(r) && <span className="text-xs font-bold text-warning">OVERDUE</span>}
      </div>
      <p className="text-sm text-muted-foreground">Ticket {r.ticket_id} · {(r.wards as { name: string } | null)?.name ?? "No ward"} · {timeAgo(r.created_at)}</p>
      {r.photo_url.startsWith("/demo/") && <DemoTag />}
      <p className="text-sm text-muted-foreground">📍 {r.lat.toFixed(5)}, {r.lng.toFixed(5)}</p>
      <Button asChild variant="outline"><a href={`https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lng}#map=18/${r.lat}/${r.lng}`} target="_blank" rel="noopener noreferrer">Open location</a></Button>
      {isStaff && <p className="text-xs text-muted-foreground">Municipality classroom prototype — no live municipal participation.</p>}
      {r.note && <p className="text-sm">“{r.note}”</p>}

      <section>
        <h2 className="mb-2 font-semibold">Timeline</h2>
        <ol className="space-y-2 border-l-2 border-border pl-4">
          {history.map((h) => <li key={h.id} className="text-sm"><b>{STATUS_LABEL[h.status]}</b> <span className="text-muted-foreground">· {timeAgo(h.changed_at)} · by {h.changed_by_role}</span></li>)}
        </ol>
      </section>

      {isStaff && nextStatus && nextStatus !== "verified" && nextStatus !== "cleaned" && (
        <Button disabled={busy} onClick={() => setStatus(nextStatus)}>Mark as “{STATUS_LABEL[nextStatus]}”</Button>
      )}

      {isStaff && (r.status === "acknowledged" || r.status === "in_progress") && <label className="block rounded-lg border border-dashed border-primary p-4 text-center text-sm">
        {busy ? "Saving…" : "📸 Upload cleanup evidence & mark Cleaned"}
        <input aria-label="Municipality cleanup photo" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) recordCleanup(f); e.target.value = ""; }} />
      </label>}
      {evidence.length > 0 && <section className="space-y-2"><h2 className="font-semibold">Municipality cleanup evidence</h2>{evidence.map((e) => <Photo key={e.id} path={e.photo_path} alt="Municipality cleanup evidence" />)}</section>}
      {verifications.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">After photos</h2>
          {verifications.map((v) => <Photo key={v.id} path={v.after_photo_url} alt="After clean-up" canView={v.user_id === userId || isStaff} />)}
        </section>
      )}

      {userId && !isStaff && ((r.user_id === userId && r.status === "cleaned") || (r.user_id !== userId && r.status === "in_progress" && r.priority !== "urgent")) && (
        <label className="block rounded-xl border border-dashed border-primary p-4 text-center text-sm">
          {busy ? "Checking…" : r.user_id === userId ? "📸 Confirm it's cleaned — upload an after-photo (+10 pts)" : "📸 Helped clean it? Upload an after-photo (+15 pts)"}
          <span className="block text-xs text-muted-foreground">You must be within {VERIFY_RADIUS_M} m of the spot.</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) verify(f); }} />
        </label>
      )}
    </div>
  );
}
