import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { HeatLayer } from "leaflet.heat";
import { CITY_CENTER, categoryInfo, isOverdue, statusTone, STATUS_LABEL } from "@/lib/eco";
import type { Report, Ward } from "@/lib/queries";

export default function ReportsMap({ reports, wards, onOpen, height = "70vh", heat = false }: { reports: Report[]; wards: Ward[]; onOpen: (id: string) => void; height?: string; heat?: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const fitted = useRef("");
  const heatLayer = useRef<L.Layer | null>(null);
  const openRef = useRef(onOpen);
  openRef.current = onOpen;

  useEffect(() => {
    if (!el.current || map.current) return;
    map.current = L.map(el.current).setView(CITY_CENTER, 13);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap" }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => { map.current?.remove(); map.current = null; heatLayer.current = null; };
  }, []);

  useEffect(() => {
    const g = layer.current;
    const m = map.current;
    if (!g || !m) return;
    g.clearLayers();
    heatLayer.current?.remove();
    heatLayer.current = null;
    wards.forEach((w) => L.circle([w.center_lat, w.center_lng], { radius: w.radius_m, color: "#2f7d55", weight: 1, fillOpacity: 0.04 }).bindTooltip(`${w.name} (demo ward)`).addTo(g));
    if (heat && reports.length) {
      const points = reports.map((r) => [r.lat, r.lng, r.priority === "urgent" ? 1 : 0.6] as [number, number, number]);
      heatLayer.current = (new HeatLayer(points, { radius: 35, blur: 25, maxZoom: 13, max: 2, minOpacity: 0.3, gradient: { 0.3: "#facc15", 0.6: "#f97316", 1: "#dc2626" } }) as unknown as L.Layer).addTo(m);
    }
    if (!heat) {
      reports.forEach((r) => {
        const cls = `eco-pin eco-pin--${statusTone(r.status)}${r.priority === "urgent" && statusTone(r.status) !== "cleaned" ? " eco-pin--urgent" : ""}`;
        const icon = L.divIcon({ className: "", html: `<div class="${cls}">${categoryInfo(r.category).emoji}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] });
        const mk = L.marker([r.lat, r.lng], { icon }).addTo(g);
        mk.bindTooltip(`${r.ticket_id} · ${STATUS_LABEL[r.status]}${isOverdue(r) ? " · OVERDUE" : ""}`);
        mk.on("click", () => openRef.current(r.id));
      });
    }
    const boundsKey = reports.map((r) => r.id).sort().join(",");
    if (reports.length && fitted.current !== boundsKey) {
      m.fitBounds(L.latLngBounds(reports.map((r) => [r.lat, r.lng] as [number, number])), { padding: [30, 30], maxZoom: 15 });
      fitted.current = boundsKey;
    }
  }, [reports, wards, heat]);

  return <div ref={el} style={{ height }} className="w-full" />;
}
