import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { CITY_CENTER, categoryInfo, isOverdue, statusTone, STATUS_LABEL } from "@/lib/eco";
import type { Report, Ward } from "@/lib/queries";

export default function ReportsMap({ reports, wards, onOpen, height = "70vh" }: { reports: Report[]; wards: Ward[]; onOpen: (id: string) => void; height?: string }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const openRef = useRef(onOpen);
  openRef.current = onOpen;

  useEffect(() => {
    if (!el.current || map.current) return;
    map.current = L.map(el.current).setView(CITY_CENTER, 13);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap" }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => { map.current?.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const g = layer.current;
    if (!g) return;
    g.clearLayers();
    wards.forEach((w) => L.circle([w.center_lat, w.center_lng], { radius: w.radius_m, color: "#2f7d55", weight: 1, fillOpacity: 0.04 }).bindTooltip(`${w.name} (demo ward)`).addTo(g));
    reports.forEach((r) => {
      const cls = `eco-pin eco-pin--${statusTone(r.status)}${r.priority === "urgent" && statusTone(r.status) !== "cleaned" ? " eco-pin--urgent" : ""}`;
      const icon = L.divIcon({ className: "", html: `<div class="${cls}">${categoryInfo(r.category).emoji}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] });
      const m = L.marker([r.lat, r.lng], { icon }).addTo(g);
      m.bindTooltip(`${r.ticket_id} · ${STATUS_LABEL[r.status]}${isOverdue(r) ? " · OVERDUE" : ""}`);
      m.on("click", () => openRef.current(r.id));
    });
    if (reports.length && map.current) map.current.fitBounds(L.latLngBounds(reports.map((r) => [r.lat, r.lng] as [number, number])), { padding: [30, 30], maxZoom: 15 });
  }, [reports, wards]);

  return <div ref={el} style={{ height }} className="w-full" />;
}
