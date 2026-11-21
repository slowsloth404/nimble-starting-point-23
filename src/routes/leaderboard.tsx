import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { leaderboardQuery } from "@/lib/queries";
import { levelFor } from "@/lib/eco";

export const Route = createFileRoute("/leaderboard")({
  head: () => ({ meta: [{ title: "Leaderboard — EcoMap" }, { name: "description", content: "Top citizens keeping Bhatkal clean." }, { property: "og:title", content: "Leaderboard — EcoMap" }, { property: "og:description", content: "Weekly and all-time eco heroes." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Board,
});

function Board() {
  const [period, setPeriod] = useState<"week" | "all">("week");
  const q = useQuery(leaderboardQuery(period));
  return (
    <div className="space-y-3 p-4">
      <h1 className="font-display text-2xl font-bold">Leaderboard</h1>
      <div className="flex gap-2">
        {(["week", "all"] as const).map((p) => <button key={p} onClick={() => setPeriod(p)} className={`rounded-full px-3 py-1 text-sm ${period === p ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{p === "week" ? "This week" : "All time"}</button>)}
      </div>
      <ol className="space-y-2">
        {(q.data ?? []).map((u, i) => (
          <li key={u.username} className="flex items-center justify-between rounded-lg border border-border bg-card p-3">
            <span><b className="mr-2">#{i + 1}</b>@{u.username} <span className="text-xs text-muted-foreground">{levelFor(u.points).name}</span></span>
            <span className="font-semibold">{u.points} pts</span>
          </li>
        ))}
        {q.data?.length === 0 && <p className="text-sm text-muted-foreground">No points yet this period.</p>}
      </ol>
    </div>
  );
}
