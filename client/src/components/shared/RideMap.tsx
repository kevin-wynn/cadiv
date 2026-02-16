import { useEffect, useRef } from "react";
import { decodePolyline } from "../../lib/format";

interface RideMapProps {
  polyline: string;
  height?: number;
  interactive?: boolean;
  className?: string;
  strokeColor?: string;
}

/**
 * Shared Leaflet map component used by both the activity feed cards
 * and the activity detail page. Tiles start invisible and fade in
 * once loaded to avoid the white-flash glitch on dark backgrounds.
 */
export default function RideMap({
  polyline,
  height = 200,
  interactive = false,
  className = "",
  strokeColor = "#6ee6ff",
}: RideMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);

  useEffect(() => {
    const L = (window as any).L;
    if (!L || !containerRef.current || mapRef.current) return;

    const points = decodePolyline(polyline);
    if (points.length === 0) return;

    const map = L.map(containerRef.current, {
      zoomControl: false,
      attributionControl: false,
      dragging: interactive,
      scrollWheelZoom: false,
      doubleClickZoom: interactive,
      touchZoom: interactive,
      boxZoom: false,
      keyboard: false,
      tap: !interactive ? false : undefined,
    });

    const tileLayer = L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png",
      { maxZoom: 18 },
    ).addTo(map);

    // Hide tiles initially, fade in once loaded to prevent white flash
    const tilePane = map.getPane("tilePane");
    if (tilePane) {
      tilePane.style.opacity = "0";
      tilePane.style.transition = "opacity 0.3s ease";
    }
    tileLayer.once("load", () => {
      if (tilePane) tilePane.style.opacity = "0.9";
    });

    const line = L.polyline(points, {
      color: strokeColor,
      weight: 2.5,
      opacity: 0.85,
      lineCap: "round",
      lineJoin: "round",
    }).addTo(map);

    map.fitBounds(line.getBounds(), { padding: [28, 28] });
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [polyline, interactive, strokeColor]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        width: "100%",
        height: `${height}px`,
        background: "#0a0a0a",
        borderRadius: "4px",
        overflow: "hidden",
      }}
    />
  );
}
