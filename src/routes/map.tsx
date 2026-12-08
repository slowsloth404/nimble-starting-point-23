import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { LazyMap } from "@/components/LazyMap";
import { reportsQuery, wardsQuery } from "@/lib/queries";
import { CATEGORIES, statusTone, type ReportCategory } from "@/lib/eco";

export const Route = createFileRoute("/map")({
  head: () => ({ meta: [{ title: "Waste map — EcoMap Bhatkal" }, { name: "description", content: "Live map of reported waste across Bhatkal demo wards." }, { property: "og:title", content: "Waste map — EcoMap" }, { property: "og:description", content: "Red = reported, orange = in progress, green = cleaned." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: MapPage,
});

function MapPage() {
  const navigate = useNavigate();
  const reports = useQuery(reportsQuery);
  const wards = useQuery(wardsQuery);
  const [cat, setCat] = useState<ReportCategory | "all">("all");
  const [tone, setTone] = useState<"all" | "reported" | "progress" | "cleaned">("all");
  const [heat, setHeat] = useState(false);
  const list = (reports.data ?? []).filter((r) => (cat === "all" || r.category === cat) && (tone === "all" || statusTone(r.status) === tone));
  return (
    <div>
      <div className="flex gap-2 overflow-x-auto p-2 text-xs">
        <Button type="button" variant="outline" size="sm" aria-pressed={heat} className={`rounded border px-2 py-1 ${heat ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card"}`} onClick={() => setHeat(!heat)}>
          {heat ? "Heat map: on" : "Heat map: off"}
        </Button>
        <select className="rounded border border-input bg-card px-2 py-1" value={tone} onChange={(e) => setTone(e.target.value as typeof tone)}>
          <option value="all">All statuses</option><option value="reported">Reported</option><option value="progress">In progress</option><option value="cleaned">Cleaned</option>
        </select>
        <select className="rounded border border-input bg-card px-2 py-1" value={cat} onChange={(e) => setCat(e.target.value as typeof cat)}>
          <option value="all">All types</option>
          {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.emoji} {c.label}</option>)}
        </select>
        <span className="self-center text-muted-foreground">{list.length} pins</span>
      </div>
      {(reports.isError || wards.isError) && <p role="alert" className="p-3 text-sm text-destructive">Map reports could not load. <Button variant="link" onClick={() => { reports.refetch(); wards.refetch(); }}>Try again</Button></p>}
      <LazyMap reports={list} wards={wards.data ?? []} heat={heat} onOpen={(id) => navigate({ to: "/reports/$id", params: { id } })} height="calc(100vh - 170px)" />
    </div>
  );
}
