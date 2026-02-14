import { useEffect, useState } from "react";
import RideMap from "./RideMap";

/**
 * Activity detail page map island.
 * Listens for a custom event dispatched by the activity page script
 * containing the polyline, then renders the shared RideMap.
 */
export default function ActivityMap() {
  const [polyline, setPolyline] = useState<string | null>(null);

  useEffect(() => {
    // Check if polyline was already set before this component mounted
    const existing = (window as any).__cadivMapPolyline;
    if (existing) setPolyline(existing);

    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.polyline) setPolyline(detail.polyline);
    };
    window.addEventListener("cadiv:show-map", handler);
    return () => window.removeEventListener("cadiv:show-map", handler);
  }, []);

  if (!polyline) return null;

  return <RideMap polyline={polyline} height={340} interactive />;
}
