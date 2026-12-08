import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { DemoTag, StatusPill } from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";
import { reportsQuery } from "@/lib/queries";
import { categoryInfo, isOpen, isOverdue, STATUS_LABEL, statusTone, timeAgo } from "@/lib/eco";

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [{ title: "Official dashboard — EcoMap" }, { name: "description", content: "Ward officials manage open waste reports." }, { property: "og:title", content: "Official dashboard — EcoMap" }, { property: "og:description", content: "Manage ward waste reports." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { isStaff, loading, userId } = useAuth();
  const q = useQuery({ ...reportsQuery, enabled: isStaff });
  if (loading) return <p className="p-6 text-sm">Loading…</p>;
  if (!isStaff) return <div className="space-y-3 p-6"><p>Access denied — authorized municipality staff only.</p><Button asChild><Link to={userId ? "/profile" : "/municipality-login"}>{userId ? "My reports" : "Municipality sign in"}</Link></Button></div>;
  if (q.isError) return <div className="p-6"><p>Reports could not load.</p><Button onClick={() => q.refetch()}>Try again</Button></div>;
  if (q.isLoading) return <p className="p-6">Loading reports…</p>;
  const open = (q.data ?? []).filter((r) => isOpen(r.status)).sort((a, b) => Number(b.priority === "urgent") - Number(a.priority === "urgent"));
  return (
    <div className="space-y-3 p-4">
      <h1 className="font-display text-2xl font-bold">Open reports ({open.length})</h1>
      <p className="text-sm text-muted-foreground">Municipality classroom prototype — no live municipal participation.</p>
      <p className="text-sm text-muted-foreground">Urgent: {open.filter((r) => r.priority === "urgent").length} · Overdue: {open.filter((r) => isOverdue(r)).length}</p>
      {open.length === 0 && <p>No open reports.</p>}
      <ul className="space-y-2">
        {open.map((r) => (
          <li key={r.id}><Link to="/reports/$id" params={{ id: r.id }} className="flex items-center justify-between rounded-lg border border-border bg-card p-3 text-sm">
            <span className="min-w-0">{r.photo_url.startsWith("/demo/") && <DemoTag />} {categoryInfo(r.category).emoji} {r.ticket_id} · {timeAgo(r.created_at)} {r.priority === "urgent" && <b className="text-destructive">URGENT</b>} {isOverdue(r) && <b className="text-warning">OVERDUE</b>}</span>
            <StatusPill tone={statusTone(r.status)}>{STATUS_LABEL[r.status]}</StatusPill>
          </Link></li>
        ))}
      </ul>
    </div>
  );
}
