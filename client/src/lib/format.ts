function isMetric(): boolean {
  return (
    typeof window !== "undefined" &&
    (window as any).__cadivPrefs?.units === "metric"
  );
}

export function fmtDistance(meters: number): string {
  if (isMetric()) {
    const km = meters / 1000;
    return km < 100 ? km.toFixed(1) : Math.round(km).toString();
  }
  const mi = meters / 1609.344;
  return mi < 100 ? mi.toFixed(1) : Math.round(mi).toString();
}

export function fmtDistanceUnit(): string {
  return isMetric() ? "km" : "mi";
}

export function fmtDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0)
    return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function fmtStatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function fmtElevation(meters: number): string {
  if (isMetric()) return Math.round(meters).toLocaleString();
  const ft = meters * 3.28084;
  return Math.round(ft).toLocaleString();
}

export function fmtElevationUnit(): string {
  return isMetric() ? "m" : "ft";
}

export function fmtSpeed(ms: number): string {
  if (isMetric()) return (ms * 3.6).toFixed(1);
  return (ms * 2.23694).toFixed(1);
}

export function fmtSpeedUnit(): string {
  return isMetric() ? "kph" : "mph";
}

export function fmtDate(dateStr: string): string {
  const d = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const days = Math.floor(diff / 86400000);

  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;

  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: d.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}

export function fmtFullDate(dateStr: string): string {
  const d = new Date(dateStr);
  return (
    d.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    }) +
    " at " +
    d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
  );
}

export function decodePolyline(encoded: string): [number, number][] {
  const points: [number, number][] = [];
  let index = 0,
    lat = 0,
    lng = 0;
  while (index < encoded.length) {
    let b: number,
      shift = 0,
      result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    points.push([lat / 1e5, lng / 1e5]);
  }
  return points;
}
