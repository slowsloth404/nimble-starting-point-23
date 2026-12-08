import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { CITY_CENTER } from "@/lib/eco";
import type { GeoFix } from "@/lib/geo";

export default function LocationPickerMap({ value, onChange }: { value: GeoFix | null; onChange: (value: GeoFix) => void }) {
  const element = useRef<HTMLDivElement>(null);
  const callback = useRef(onChange);
  callback.current = onChange;
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.CircleMarker | null>(null);
  useEffect(() => {
    if (!element.current) return;
    const m = L.map(element.current).setView(CITY_CENTER, 14);
    map.current = m;
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap" }).addTo(m);
    m.on("click", (event: L.LeafletMouseEvent) => callback.current({ lat: event.latlng.lat, lng: event.latlng.lng, accuracy: 0 }));
    return () => { m.remove(); map.current = null; marker.current = null; };
  }, []);
  useEffect(() => {
    if (!map.current || !value) return;
    marker.current?.remove();
    marker.current = L.circleMarker([value.lat, value.lng], { radius: 9, className: "eco-location-selection" }).addTo(map.current);
    map.current.panTo([value.lat, value.lng]);
  }, [value]);
  return <div ref={element} aria-label="Select report location" className="h-64 w-full rounded-lg" />;
}