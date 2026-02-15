/**
 * Unit-aware formatters for the mobile app.
 * Mirrors client/src/lib/format.ts from the web app.
 */

let _units: "imperial" | "metric" = "imperial";

export function setUnits(units: "imperial" | "metric") {
  _units = units;
}

export function isMetric(): boolean {
  return _units === "metric";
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

  // Compare calendar dates (not time diff) to avoid "Today" for yesterday's late messages
  const dDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const nDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((nDate.getTime() - dDate.getTime()) / 86400000);

  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;

  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: d.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}
