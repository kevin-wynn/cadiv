import { useState } from "react";
import type { DayWeather } from "../../lib/types";

// ═══════════════════════════════════════════════════════════════
// WEATHER ICON SVGs
// ═══════════════════════════════════════════════════════════════

const WEATHER_ICONS: Record<string, React.ReactNode> = {
  clear: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="5" />
      <line x1="12" y1="1" x2="12" y2="3" />
      <line x1="12" y1="21" x2="12" y2="23" />
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <line x1="1" y1="12" x2="3" y2="12" />
      <line x1="21" y1="12" x2="23" y2="12" />
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </svg>
  ),
  partly_cloudy: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M17 18a5 5 0 00-5-5h-.5A3.5 3.5 0 008 16.5H7a3 3 0 000 6h10a3 3 0 100-6z"
        opacity="0.5"
      />
      <circle cx="14" cy="8" r="4" />
      <line x1="14" y1="1" x2="14" y2="2.5" />
      <line x1="21" y1="8" x2="19.5" y2="8" />
      <line x1="18.95" y1="3.05" x2="17.89" y2="4.11" />
      <line x1="9.05" y1="3.05" x2="10.11" y2="4.11" />
    </svg>
  ),
  overcast: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z" />
    </svg>
  ),
  fog: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    >
      <path d="M3 12h18M3 16h18M3 8h18" />
    </svg>
  ),
  drizzle: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z" />
      <line x1="8" y1="19" x2="8" y2="21" />
      <line x1="12" y1="19" x2="12" y2="21" />
      <line x1="16" y1="19" x2="16" y2="21" />
    </svg>
  ),
  rain: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z" />
      <line x1="8" y1="19" x2="7" y2="22" />
      <line x1="12" y1="19" x2="11" y2="22" />
      <line x1="16" y1="19" x2="15" y2="22" />
    </svg>
  ),
  heavy_rain: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z" />
      <line x1="8" y1="19" x2="6" y2="23" />
      <line x1="12" y1="19" x2="10" y2="23" />
      <line x1="16" y1="19" x2="14" y2="23" />
    </svg>
  ),
  snow: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z" />
      <circle cx="8" cy="21" r="0.5" fill="currentColor" />
      <circle cx="12" cy="21" r="0.5" fill="currentColor" />
      <circle cx="16" cy="21" r="0.5" fill="currentColor" />
    </svg>
  ),
  freezing: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z" />
      <line x1="12" y1="18" x2="12" y2="22" />
      <line x1="10" y1="20" x2="14" y2="20" />
    </svg>
  ),
  thunderstorm: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z" />
      <path d="M13 16l-2 4h4l-2 4" />
    </svg>
  ),
};

const SEVERITY_COLORS: Record<string, string> = {
  clear: "#f59e0b",
  mild: "#9a9a9a",
  moderate: "#6ee6ff",
  severe: "#ff6b6b",
};

function cToF(c: number): number {
  return Math.round(c * 1.8 + 32);
}

function kmhToMph(k: number): number {
  return Math.round(k * 0.621371);
}

// ═══════════════════════════════════════════════════════════════
// COMPACT BADGE (for feed cards)
// ═══════════════════════════════════════════════════════════════

export function WeatherBadgeCompact({ weather }: { weather: DayWeather }) {
  const color = SEVERITY_COLORS[weather.condition.severity] || "#9a9a9a";
  const icon = WEATHER_ICONS[weather.condition.icon] || WEATHER_ICONS.overcast;
  const highF = cToF(weather.tempHigh);
  const lowF = cToF(weather.tempLow);

  return (
    <div
      className="flex items-center gap-1.5 px-2 py-1 rounded-sm border bg-[#111]"
      style={{ borderColor: color + "22" }}
    >
      <span className="w-3 h-3 flex-shrink-0" style={{ color }}>
        {icon}
      </span>
      <span className="text-[0.6rem] font-semibold" style={{ color }}>
        {highF}°
      </span>
      <span className="text-[0.6rem] text-[#666]">/</span>
      <span className="text-[0.6rem] text-[#888]">{lowF}°</span>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// FULL WEATHER SECTION (for activity detail page)
// ═══════════════════════════════════════════════════════════════

export function WeatherSection({
  weather,
  summary,
}: {
  weather: DayWeather;
  summary: string;
}) {
  const color = SEVERITY_COLORS[weather.condition.severity] || "#9a9a9a";
  const icon = WEATHER_ICONS[weather.condition.icon] || WEATHER_ICONS.overcast;
  const highF = cToF(weather.tempHigh);
  const lowF = cToF(weather.tempLow);
  const feelsHighF = cToF(weather.apparentHigh);
  const feelsLowF = cToF(weather.apparentLow);
  const windMph = kmhToMph(weather.windSpeedMax);
  const gustMph = kmhToMph(weather.windGustMax);

  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const windDir = dirs[Math.round(weather.windDirection / 45) % 8];

  return (
    <div className="border border-[#1e1e1e] rounded bg-[#111] overflow-hidden">
      {/* Header row */}
      <div className="flex items-center gap-3 px-3 py-2.5 border-b border-[#1a1a1a]">
        <span className="w-5 h-5 flex-shrink-0" style={{ color }}>
          {icon}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-[0.78rem] font-semibold text-chalk">
            {weather.condition.label}
          </p>
          <p className="text-[0.65rem] text-[#888]">{summary}</p>
        </div>
        <div className="text-right flex-shrink-0">
          <p
            className="font-display text-lg font-bold leading-tight"
            style={{ color }}
          >
            {highF}°
            <span className="text-[0.7rem] text-[#888] font-sans font-medium">
              /{lowF}°
            </span>
          </p>
        </div>
      </div>

      {/* Detail grid */}
      <div className="grid grid-cols-2 gap-px bg-[#1a1a1a]">
        <div className="bg-[#111] px-3 py-2">
          <p className="text-[0.55rem] font-bold uppercase tracking-[0.12em] text-[#888]">
            Feels Like
          </p>
          <p className="font-display text-[0.85rem] font-semibold text-chalk mt-0.5">
            {feelsHighF}°
            <span className="text-[0.65rem] text-[#888] font-sans font-medium">
              /{feelsLowF}°F
            </span>
          </p>
        </div>
        <div className="bg-[#111] px-3 py-2">
          <p className="text-[0.55rem] font-bold uppercase tracking-[0.12em] text-[#888]">
            Wind
          </p>
          <p className="font-display text-[0.85rem] font-semibold text-chalk mt-0.5">
            {windMph}
            <span className="text-[0.65rem] text-[#888] font-sans font-medium">
              {" "}
              mph {windDir}
            </span>
          </p>
        </div>
        <div className="bg-[#111] px-3 py-2">
          <p className="text-[0.55rem] font-bold uppercase tracking-[0.12em] text-[#888]">
            Precipitation
          </p>
          <p className="font-display text-[0.85rem] font-semibold text-chalk mt-0.5">
            {weather.precipProb}
            <span className="text-[0.65rem] text-[#888] font-sans font-medium">
              % chance
            </span>
          </p>
        </div>
        <div className="bg-[#111] px-3 py-2">
          <p className="text-[0.55rem] font-bold uppercase tracking-[0.12em] text-[#888]">
            Humidity
          </p>
          <p className="font-display text-[0.85rem] font-semibold text-chalk mt-0.5">
            {weather.humidity}
            <span className="text-[0.65rem] text-[#888] font-sans font-medium">
              %
            </span>
          </p>
        </div>
        {gustMph > windMph && (
          <div className="bg-[#111] px-3 py-2">
            <p className="text-[0.55rem] font-bold uppercase tracking-[0.12em] text-[#888]">
              Gusts
            </p>
            <p className="font-display text-[0.85rem] font-semibold text-chalk mt-0.5">
              {gustMph}
              <span className="text-[0.65rem] text-[#888] font-sans font-medium">
                {" "}
                mph
              </span>
            </p>
          </div>
        )}
        <div className="bg-[#111] px-3 py-2">
          <p className="text-[0.55rem] font-bold uppercase tracking-[0.12em] text-[#888]">
            UV Index
          </p>
          <p className="font-display text-[0.85rem] font-semibold text-chalk mt-0.5">
            {weather.uvIndexMax.toFixed(1)}
          </p>
        </div>
      </div>

      {/* Sunrise/Sunset */}
      {(weather.sunrise || weather.sunset) && (
        <div className="flex items-center justify-center gap-6 px-3 py-2 border-t border-[#1a1a1a]">
          {weather.sunrise && (
            <span className="text-[0.65rem] text-[#888]">
              <span className="text-[#f59e0b]">↑</span> {weather.sunrise}
            </span>
          )}
          {weather.sunset && (
            <span className="text-[0.65rem] text-[#888]">
              <span className="text-[#6e7a8b]">↓</span> {weather.sunset}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// FORECAST CARD (for training/coaching pages)
// ═══════════════════════════════════════════════════════════════

const VERDICT_CONFIG: Record<
  string,
  { color: string; bg: string; border: string; label: string }
> = {
  send_it: {
    color: "#4ade80",
    bg: "#0a1a10",
    border: "#1a3020",
    label: "Send It",
  },
  decent: {
    color: "#6ee6ff",
    bg: "#0a1215",
    border: "#0e2a30",
    label: "Decent",
  },
  iffy: {
    color: "#f0a050",
    bg: "#150f07",
    border: "#2a2215",
    label: "Iffy",
  },
  nope: {
    color: "#ff6b6b",
    bg: "#1a0a0a",
    border: "#301515",
    label: "Nope",
  },
};

export function ForecastPanel({
  days,
  advice,
}: {
  days: DayWeather[];
  advice: import("../../lib/types").RideAdvice[];
}) {
  const [selected, setSelected] = useState(0);
  const day = days[selected];
  const adv = advice[selected];
  if (!day || !adv) return null;

  const vc = VERDICT_CONFIG[adv.verdict] || VERDICT_CONFIG.decent;
  const icon = WEATHER_ICONS[day.condition.icon] || WEATHER_ICONS.overcast;
  const highF = cToF(day.tempHigh);
  const lowF = cToF(day.tempLow);
  const feelsHighF = cToF(day.apparentHigh);
  const windMph = kmhToMph(day.windSpeedMax);
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const windDir = dirs[Math.round(day.windDirection / 45) % 8];

  return (
    <div>
      {/* ── Horizontal day selector ── */}
      <div className="flex gap-px">
        {days.map((d, i) => {
          const a = advice[i];
          if (!a) return null;
          const v = VERDICT_CONFIG[a.verdict] || VERDICT_CONFIG.decent;
          const isActive = i === selected;
          const ic = WEATHER_ICONS[d.condition.icon] || WEATHER_ICONS.overcast;
          return (
            <button
              key={d.date}
              type="button"
              onClick={() => setSelected(i)}
              className="flex-1 flex flex-col items-center py-2 rounded-sm transition-all cursor-pointer"
              style={{
                background: isActive ? v.color + "14" : "transparent",
                borderBottom: isActive
                  ? `2px solid ${v.color}`
                  : "2px solid transparent",
              }}
            >
              <span
                className="text-[0.55rem] font-bold uppercase tracking-[0.08em]"
                style={{ color: isActive ? v.color : "#666" }}
              >
                {i === 0 ? "Today" : a.dayLabel}
              </span>
              <span
                className="w-3 h-3 mt-1"
                style={{
                  color: isActive
                    ? SEVERITY_COLORS[d.condition.severity] || "#9a9a9a"
                    : "#555",
                }}
              >
                {ic}
              </span>
              <span
                className="font-display text-[0.7rem] font-bold mt-0.5"
                style={{ color: isActive ? "#f3f3f3" : "#888" }}
              >
                {cToF(d.tempHigh)}°
              </span>
              <span className="text-[0.5rem] text-[#555]">
                {cToF(d.tempLow)}°
              </span>
              {/* Score dot */}
              <span
                className="w-1.5 h-1.5 rounded-full mt-1"
                style={{ background: v.color + (isActive ? "cc" : "55") }}
              />
            </button>
          );
        })}
      </div>

      {/* ── Selected day detail ── */}
      <div
        className="mt-2 rounded border overflow-hidden"
        style={{ borderColor: vc.border, background: vc.bg }}
      >
        {/* Verdict + message */}
        <div className="flex items-center gap-2.5 px-3 pt-3 pb-1.5">
          <span
            className="w-3.5 h-3.5 flex-shrink-0"
            style={{
              color: SEVERITY_COLORS[day.condition.severity] || "#9a9a9a",
            }}
          >
            {icon}
          </span>
          <span
            className="font-display text-[0.9rem] font-bold"
            style={{ color: vc.color }}
          >
            {highF}°
            <span className="text-[0.65rem] text-[#888] font-sans font-normal">
              /{lowF}°
            </span>
          </span>
          <span className="text-[0.6rem] text-[#888]">
            {day.condition.label}
          </span>
          <span className="flex-1" />
          <span
            className="text-[0.55rem] font-bold uppercase tracking-[0.1em] px-1.5 py-0.5 rounded-sm border"
            style={{
              color: vc.color,
              borderColor: vc.color + "33",
              background: vc.color + "12",
            }}
          >
            {vc.label}
          </span>
          <span
            className="font-display text-[0.7rem] font-bold"
            style={{ color: vc.color }}
          >
            {adv.score}
          </span>
        </div>

        <p
          className="px-3 pb-2.5 text-[0.7rem] leading-relaxed"
          style={{ color: vc.color + "cc" }}
        >
          {adv.message}
        </p>

        {/* Compact metrics row */}
        <div className="grid grid-cols-4 gap-px bg-[#1a1a1a] border-t border-[#1a1a1a]">
          <div
            style={{ background: vc.bg }}
            className="px-2.5 py-1.5 text-center"
          >
            <p className="text-[0.5rem] font-bold uppercase tracking-[0.1em] text-[#777]">
              Feels
            </p>
            <p className="font-display text-[0.72rem] font-semibold text-chalk">
              {feelsHighF}°
            </p>
          </div>
          <div
            style={{ background: vc.bg }}
            className="px-2.5 py-1.5 text-center"
          >
            <p className="text-[0.5rem] font-bold uppercase tracking-[0.1em] text-[#777]">
              Wind
            </p>
            <p className="font-display text-[0.72rem] font-semibold text-chalk">
              {windMph}
              <span className="text-[0.5rem] text-[#888] font-sans">
                {" "}
                {windDir}
              </span>
            </p>
          </div>
          <div
            style={{ background: vc.bg }}
            className="px-2.5 py-1.5 text-center"
          >
            <p className="text-[0.5rem] font-bold uppercase tracking-[0.1em] text-[#777]">
              Rain
            </p>
            <p className="font-display text-[0.72rem] font-semibold text-chalk">
              {day.precipProb}%
            </p>
          </div>
          <div
            style={{ background: vc.bg }}
            className="px-2.5 py-1.5 text-center"
          >
            <p className="text-[0.5rem] font-bold uppercase tracking-[0.1em] text-[#777]">
              Humid
            </p>
            <p className="font-display text-[0.72rem] font-semibold text-chalk">
              {day.humidity}%
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
