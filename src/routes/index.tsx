import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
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

function Home() {
  const { session, profile } = useAuth();
  const stats = useQuery(statsQuery);
  const reports = useQuery(reportsQuery);

  const s = stats.data;
  return (
    <div className="space-y-6 p-4">
      <section className="rounded-2xl bg-primary p-5 text-primary-foreground">
        <h1 className="font-display text-3xl font-extrabold leading-tight">See waste. Snap it. Watch it get cleaned.</h1>
        <p className="mt-2 text-sm opacity-90">Your report gets a tracking ticket. Municipality participation is simulated for this classroom prototype.</p>
        <div className="mt-4 flex gap-2">
          <Button asChild variant="secondary"><Link to="/report">Report waste</Link></Button>
          <Button asChild variant="outline" className="border-primary-foreground/40 bg-transparent text-primary-foreground"><Link to="/map">Open map</Link></Button>
        </div>
      </section>

      {!session || !profile ? null : <p className="text-sm">Welcome back, <b>@{profile.username}</b> — {profile.points} points.</p>}

      <section className="rounded-xl border border-dashed border-warning bg-card p-4">
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold">College prototype <DemoTag /></div>
        <p className="text-sm text-muted-foreground">Bhatkal demo wards and sample reports. Municipal notifications are simulated; no live municipality is connected.</p>
        <Button asChild size="sm" variant="outline" className="mt-3"><Link to="/municipality-login">Municipality sign in</Link></Button>
      </section>

      {stats.isError && <p role="alert" className="text-sm text-destructive">Statistics could not load. Please try again.</p>}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Reports", s?.total_reports ?? "—"],
          ["Cleaned", s?.cleaned ?? "—"],
          ["Avg response", formatHours(s?.avg_response_hours)],
          ["Active citizens", s?.active_citizens ?? "—"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-border bg-card p-3">
            <div className="font-display text-2xl font-bold">{v}</div>
            <div className="text-xs text-muted-foreground">{k}</div>
          </div>
        ))}
      </section>

      <section>
        <h2 className="mb-2 font-display text-lg font-bold">Latest reports</h2>
        {reports.isError && <p role="alert">Reports could not load. Please try again.</p>}
        <ul className="space-y-2">
          {(reports.data ?? []).slice(0, 6).map((r) => (
            <li key={r.id}>
              <Link to="/reports/$id" params={{ id: r.id }} className="flex items-center justify-between rounded-lg border border-border bg-card p-3">
                <span className="min-w-0 text-sm">{r.photo_url.startsWith("/demo/") && <DemoTag />} {categoryInfo(r.category).emoji} {categoryInfo(r.category).label} <span className="text-muted-foreground">· {timeAgo(r.created_at)}</span></span>
                <StatusPill tone={statusTone(r.status)}>{STATUS_LABEL[r.status]}</StatusPill>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
