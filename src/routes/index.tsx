import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { DemoTag, StatusPill } from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";
import { reportsQuery, statsQuery } from "@/lib/queries";
import { categoryInfo, formatHours, STATUS_LABEL, statusTone, timeAgo } from "@/lib/eco";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "EcoMap — Report civic waste in Bhatkal" },
      { name: "description", content: "Snap a photo of garbage, burning or stagnant water and track the clean-up in your ward." },
      { property: "og:title", content: "EcoMap — Report civic waste in Bhatkal" },
      { property: "og:description", content: "Snap, report and track waste clean-ups ward by ward." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Home,
});

const DEMO = [
  { label: "Citizen", email: "citizen@ecomap-demo.in", password: "EcoCitizen#2026", to: "/report" },
  { label: "Official", email: "official@ecomap-demo.in", password: "EcoOfficial#2026", to: "/dashboard" },
] as const;

function Home() {
  const { session, profile } = useAuth();
  const navigate = useNavigate();
  const stats = useQuery(statsQuery);
  const reports = useQuery(reportsQuery);

  async function demoLogin(d: (typeof DEMO)[number]) {
    await supabase.auth.signOut();
    const { error } = await supabase.auth.signInWithPassword({ email: d.email, password: d.password });
    if (error) { toast.error(error.message); return; }
    toast.success(`Signed in as demo ${d.label.toLowerCase()}`);
    navigate({ to: d.to });
  }

  const s = stats.data;
  return (
    <div className="space-y-6 p-4">
      <section className="rounded-2xl bg-primary p-5 text-primary-foreground">
        <h1 className="font-display text-3xl font-extrabold leading-tight">See waste. Snap it. Watch it get cleaned.</h1>
        <p className="mt-2 text-sm opacity-90">Your report goes straight to the ward office, with a ticket you can track.</p>
        <div className="mt-4 flex gap-2">
          <Button asChild variant="secondary"><Link to="/report">Report waste</Link></Button>
          <Button asChild variant="outline" className="border-primary-foreground/40 bg-transparent text-primary-foreground"><Link to="/map">Open map</Link></Button>
        </div>
      </section>

      {!session || !profile ? null : <p className="text-sm">Welcome back, <b>@{profile.username}</b> — {profile.points} points.</p>}

      <section className="rounded-xl border border-dashed border-warning bg-card p-4">
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold">Try it instantly <DemoTag /></div>
        <div className="flex flex-wrap gap-2">
          {DEMO.map((d) => <Button key={d.label} size="sm" variant="outline" onClick={() => demoLogin(d)}>Demo {d.label}</Button>)}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Demo accounts are shared test accounts. Admin access is for the project owner only.</p>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Reports", s?.total_reports ?? "—"],
          ["Cleaned", s?.cleaned ?? "—"],
          ["Avg response", formatHours(s?.avg_response_hours)],
          ["Est. waste removed", s ? `${s.est_waste_kg} kg` : "—"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-border bg-card p-3">
            <div className="font-display text-2xl font-bold">{v}</div>
            <div className="text-xs text-muted-foreground">{k}</div>
          </div>
        ))}
      </section>

      <section>
        <h2 className="mb-2 font-display text-lg font-bold">Latest reports</h2>
        <ul className="space-y-2">
          {(reports.data ?? []).slice(0, 6).map((r) => (
            <li key={r.id}>
              <Link to="/reports/$id" params={{ id: r.id }} className="flex items-center justify-between rounded-lg border border-border bg-card p-3">
                <span className="text-sm">{categoryInfo(r.category).emoji} {categoryInfo(r.category).label} <span className="text-muted-foreground">· {timeAgo(r.created_at)}</span></span>
                <StatusPill tone={statusTone(r.status)}>{STATUS_LABEL[r.status]}</StatusPill>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
