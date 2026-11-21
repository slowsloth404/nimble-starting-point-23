import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Home, Map, Plus, Trophy, User, LayoutDashboard, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { levelFor } from "@/lib/eco";

export function AppShell({ children }: { children: ReactNode }) {
  const { profile, isStaff, isAdmin, session, loading } = useAuth();
  const items = [
    { to: "/", label: "Home", icon: Home },
    { to: "/map", label: "Map", icon: Map },
    { to: "/report", label: "Report", icon: Plus },
    { to: "/leaderboard", label: "Ranks", icon: Trophy },
    isStaff ? { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard } : { to: "/profile", label: "Me", icon: User },
    ...(isAdmin ? [{ to: "/admin", label: "Admin", icon: ShieldCheck } as const] : []),
  ] as const;
  return (
    <div className="min-h-screen bg-background pb-20">
      <header className="sticky top-0 z-[500] flex items-center justify-between border-b border-border bg-background/95 px-4 py-3 backdrop-blur">
        <Link to="/" className="font-display text-lg font-bold text-primary">EcoMap <span className="text-xs font-normal text-muted-foreground">Bhatkal</span></Link>
        {profile ? (
          <Link to="/profile" className="text-sm text-muted-foreground">@{profile.username} · <span className="font-semibold text-foreground">{levelFor(profile.points).name}</span></Link>
        ) : loading ? (
          <span className="text-sm text-muted-foreground">…</span>
        ) : session ? (
          <Link to="/profile" className="text-sm font-semibold text-primary">My account</Link>
        ) : (
          <Link to="/auth" className="text-sm font-semibold text-primary">Sign in</Link>
        )}
      </header>
      <main className="mx-auto max-w-3xl">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-[500] grid border-t border-border bg-card" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((it) => (
          <Link key={it.to} to={it.to} className="flex flex-col items-center gap-0.5 py-2 text-xs text-muted-foreground" activeProps={{ className: "text-primary font-semibold" }} activeOptions={{ exact: it.to === "/" }}>
            <it.icon className="h-5 w-5" />
            {it.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

export function StatusPill({ tone, children }: { tone: "reported" | "progress" | "cleaned"; children: ReactNode }) {
  const cls = { reported: "bg-status-reported", progress: "bg-status-progress", cleaned: "bg-status-cleaned" }[tone];
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold text-primary-foreground ${cls}`}>{children}</span>;
}

export function DemoTag() {
  return <span className="rounded border border-dashed border-warning px-1.5 text-[10px] font-bold uppercase tracking-wide text-warning">Demo</span>;
}
