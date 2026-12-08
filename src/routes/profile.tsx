import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { StatusPill } from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";
import { categoryInfo, levelFor, STATUS_LABEL, statusTone, timeAgo } from "@/lib/eco";

export const Route = createFileRoute("/profile")({
  head: () => ({ meta: [{ title: "My profile — EcoMap" }, { name: "description", content: "Your points, badges, reports and notifications." }, { property: "og:title", content: "My profile — EcoMap" }, { property: "og:description", content: "Your EcoMap progress." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Profile,
});

function Profile() {
  const { userId, profile, roles, isStaff, loading, signOut } = useAuth();
  const data = useQuery({
    queryKey: ["me", "page", userId],
    enabled: !!userId,
    refetchInterval: 10000,
    queryFn: async () => {
      if (!userId) throw new Error("Sign in to view your reports.");
      const [r, n, b] = await Promise.all([
        supabase.from("reports").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
        supabase.from("notifications").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(20),
        supabase.from("user_badges").select("*, badges(*)").eq("user_id", userId),
      ]);
      if (r.error || n.error || b.error) throw r.error ?? n.error ?? b.error;
      return { reports: r.data ?? [], notes: n.data ?? [], badges: b.data ?? [] };
    },
  });
  if (loading) return <div className="p-6 text-center text-sm text-muted-foreground">Loading…</div>;
  if (!userId || !profile) return <div className="p-6 text-center"><Button asChild><Link to="/auth">Sign in</Link></Button></div>;
  const lvl = levelFor(profile.points);
  return (
    <div className="space-y-5 p-4">
      <div className="rounded-xl bg-card p-4 border border-border">
        <h1 className="font-display text-2xl font-bold">@{profile.username}</h1>
        <p className="text-sm text-muted-foreground">{roles.join(", ")} · {profile.points} pts · {lvl.name}</p>
        {lvl.next && <><Progress value={lvl.progress * 100} className="mt-2" /><p className="mt-1 text-xs text-muted-foreground">{(lvl.nextAt ?? 0) - profile.points} pts to {lvl.next}</p></>}
      </div>
      {isStaff && <Button asChild variant="outline"><Link to="/dashboard">Open official dashboard</Link></Button>}
      <section><h2 className="mb-2 font-semibold">Badges</h2>
        <div className="flex flex-wrap gap-2">{(data.data?.badges ?? []).map((b) => <span key={b.badge_code} className="rounded-full bg-accent px-3 py-1 text-sm">🏅 {(b.badges as { name: string } | null)?.name}</span>)}
        {data.data?.badges.length === 0 && <p className="text-sm text-muted-foreground">Report your first spot to earn a badge.</p>}</div>
      </section>
      <section><h2 className="mb-2 font-semibold">Notifications</h2>
        <ul className="space-y-1 text-sm">{(data.data?.notes ?? []).map((n) => <li key={n.id} className="rounded border border-border bg-card p-2">{n.message} <span className="text-xs text-muted-foreground">· {timeAgo(n.created_at)}</span></li>)}</ul>
      </section>
      {data.isError && <p role="alert" className="text-sm text-destructive">Your reports could not load. <Button variant="link" onClick={() => data.refetch()}>Try again</Button></p>}
      <section><h2 className="mb-2 font-semibold">My reports</h2>
        {data.data?.reports.length === 0 && <p className="text-sm text-muted-foreground">No reports yet.</p>}
        <ul className="space-y-2">{(data.data?.reports ?? []).map((r) => <li key={r.id}><Link to="/reports/$id" params={{ id: r.id }} className="flex justify-between rounded border border-border bg-card p-2 text-sm"><span>{categoryInfo(r.category).emoji} {r.ticket_id}</span><StatusPill tone={statusTone(r.status)}>{STATUS_LABEL[r.status]}</StatusPill></Link></li>)}</ul>
      </section>
      <Button variant="ghost" onClick={signOut}>Sign out</Button>
    </div>
  );
}
