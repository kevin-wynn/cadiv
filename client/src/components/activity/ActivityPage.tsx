import { useEffect, useRef, useState } from "react";
import {
  computeRiderXp,
  estimateRideXp,
  getNextLevel,
  getRiderLevel,
  type RiderXpInput,
} from "../../lib/levels";
import type { RideWeatherReport } from "../../lib/types";
import RideMap from "../shared/RideMap";
import { Tip } from "../shared/Tooltip";
import { WeatherSection } from "../shared/WeatherBadge";

// ════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════

interface WhoopData {
  whoopId: string;
  sportName: string;
  strain: number | null;
  scoreState: string | null;
  averageHeartRate: number | null;
  maxHeartRate: number | null;
  kilojoules: number | null;
  percentRecorded: number | null;
  distanceMeters: number | null;
  altitudeGainMeters: number | null;
  zoneDurations: {
    zone0: number;
    zone1: number;
    zone2: number;
    zone3: number;
    zone4: number;
    zone5: number;
  } | null;
}

interface Activity {
  id: string;
  stravaId?: string;
  sources?: ("strava" | "whoop")[];
  whoopData?: WhoopData | null;
  name: string;
  sportType: string;
  startDateLocal: string;
  distance: number;
  movingTime: number;
  elapsedTime: number;
  totalElevationGain: number;
  averageSpeed: number | null;
  maxSpeed: number | null;
  averageWatts: number | null;
  weightedAverageWatts: number | null;
  maxWatts: number | null;
  averageHeartrate: number | null;
  maxHeartrate: number | null;
  hasHeartrate: boolean;
  averageCadence: number | null;
  kilojoules: number | null;
  calories: number | null;
  sufferScore: number | null;
  deviceWatts: boolean;
  prCount: number;
  achievementCount: number;
  description: string | null;
  deviceName: string | null;
  gearId: string | null;
  timezone: string | null;
  trainer: boolean;
  commute: boolean;
  elevHigh: number | null;
  elevLow: number | null;
  averageTemp: number | null;
  mapSummaryPolyline: string | null;
  mapPolyline: string | null;
}

interface RideTag {
  label: string;
  color: string;
}
interface ActivityComparison {
  label: string;
  type: string;
  thisRide: number;
  yourAvg: number;
  pctDiff: number;
  unit: string;
}
interface FitnessImpact {
  ctlBefore: number;
  ctlAfter: number;
  atlBefore: number;
  atlAfter: number;
  tsbBefore: number;
  tsbAfter: number;
}
interface ActivityInsight {
  title: string;
  body: string;
  type: "positive" | "improvement" | "neutral";
  metric?: string;
}
interface WeekContext {
  ridesThisWeek: number;
  tssThisWeek: number;
  hoursThisWeek: number;
}
interface Efficiency {
  powerToHr: number | null;
  recentAvgPowerToHr: number | null;
  pctDiff: number | null;
}

interface Analysis {
  rideType: string;
  rideLabel: string;
  rideDescription: string;
  performanceScore: number;
  tss: number | null;
  intensityFactor: number | null;
  normalizedPower: number | null;
  estimatedFtp: number | null;
  tags: RideTag[];
  comparisons: ActivityComparison[];
  fitnessImpact: FitnessImpact | null;
  insights: ActivityInsight[];
  efficiency: Efficiency | null;
  movingRatio: number;
  weekContext: WeekContext | null;
}

// ════════════════════════════════════════════════════════════════
// FORMATTERS
// ════════════════════════════════════════════════════════════════

function _isMetric() {
  return (
    typeof window !== "undefined" &&
    (window as any).__cadivPrefs?.units === "metric"
  );
}
function fmtDist(m: number) {
  if (_isMetric()) {
    const km = m / 1000;
    return km < 100 ? km.toFixed(1) : Math.round(km).toString();
  }
  const mi = m / 1609.344;
  return mi < 100 ? mi.toFixed(1) : Math.round(mi).toString();
}
function fmtDistUnit() {
  return _isMetric() ? "km" : "mi";
}
function fmtElev(m: number) {
  if (_isMetric()) return Math.round(m).toLocaleString();
  return Math.round(m * 3.28084).toLocaleString();
}
function fmtElevUnit() {
  return _isMetric() ? "m" : "ft";
}
function fmtSpeed(ms: number) {
  if (_isMetric()) return (ms * 3.6).toFixed(1);
  return (ms * 2.23694).toFixed(1);
}
function fmtSpeedUnit() {
  return _isMetric() ? "kph" : "mph";
}
function fmtDur(sec: number) {
  const h = Math.floor(sec / 3600),
    m = Math.floor((sec % 3600) / 60),
    s = sec % 60;
  return h > 0
    ? `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`
    : `${m}:${s.toString().padStart(2, "0")}`;
}
function fmtFullDate(d: Date) {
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
function sportLabel(st: string) {
  const m: Record<string, string> = {
    Ride: "Road",
    MountainBikeRide: "MTB",
    GravelRide: "Gravel",
    EBikeRide: "E-Bike",
    EMountainBikeRide: "E-MTB",
    VirtualRide: "Virtual",
    Velodrome: "Track",
    Handcycle: "Handcycle",
  };
  return m[st] || st;
}

// ════════════════════════════════════════════════════════════════
// SCORE RING
// ════════════════════════════════════════════════════════════════

function RideScore({ score }: { score: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const size = 260;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);
    const cx = size / 2,
      cy = size / 2,
      r = 108,
      lw = 5;
    const startAngle = -Math.PI / 2;
    const endAngle = startAngle + 2 * Math.PI * (score / 100);

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, 2 * Math.PI);
    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth = lw;
    ctx.stroke();

    if (score > 0) {
      const color =
        score >= 80
          ? "#6ee6ff"
          : score >= 60
            ? "#4ade80"
            : score >= 40
              ? "#f0a050"
              : "#ff6b6b";
      ctx.beginPath();
      ctx.arc(cx, cy, r, startAngle, endAngle);
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r, startAngle, endAngle);
      ctx.strokeStyle = color;
      ctx.lineWidth = lw + 4;
      ctx.globalAlpha = 0.15;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }, [score]);

  return (
    <div className="relative w-[260px] h-[260px] flex-shrink-0">
      <canvas
        ref={canvasRef}
        className="block w-full h-full"
        width={260}
        height={260}
      />
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-[3.8rem] font-bold text-chalk leading-none">
          {score}
        </span>
        <span className="text-[0.65rem] font-bold tracking-[0.18em] uppercase text-[#555] text-center mt-1.5 leading-tight">
          RIDE
          <br />
          SCORE
        </span>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// XP GAINED BANNER
// ════════════════════════════════════════════════════════════════

function XpGainedBanner({
  activity,
  insightsData,
}: {
  activity: Activity;
  insightsData: RiderXpInput | null;
}) {
  const rideXp = estimateRideXp({
    distance: activity.distance,
    movingTime: activity.movingTime,
    totalElevationGain: activity.totalElevationGain,
    averageWatts: activity.averageWatts,
    tss: null,
  });

  if (!insightsData) {
    return (
      <div className="flex items-center gap-3 border border-[#1e1e1e] rounded bg-[#111] px-4 py-3 mt-4">
        <span className="text-lg">⚡</span>
        <div>
          <p className="font-display text-sm font-bold text-[#6ee6ff]">
            +{rideXp} XP
          </p>
          <p className="text-xs text-[#888]">earned from this ride</p>
        </div>
      </div>
    );
  }

  const currentXp = computeRiderXp(insightsData);
  const level = getRiderLevel(currentXp);
  const next = getNextLevel(currentXp);
  const toNext = next ? next.min - currentXp : 0;

  return (
    <div className="flex items-center gap-4 border border-[#1e1e1e] rounded bg-[#111] px-4 py-3 mt-4">
      <span className="text-lg">⚡</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-3">
          <p className="font-display text-sm font-bold text-[#6ee6ff]">
            +{rideXp} XP
          </p>
          <span
            className="text-[0.6rem] font-bold tracking-wider uppercase px-2 py-0.5 border rounded-sm"
            style={{ borderColor: level.color + "44", color: level.color }}
          >
            Lv.{level.level} {level.name}
          </span>
        </div>
        {next && (
          <p className="text-xs text-[#888] mt-0.5">
            {toNext > 0 ? `${toNext} XP to ${next.name}` : "MAX LEVEL"}
          </p>
        )}
      </div>
      {next && (
        <a
          href="/app/training/levels"
          className="text-[0.65rem] font-semibold text-[#6ee6ff] hover:underline flex-shrink-0"
        >
          View Levels →
        </a>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// SOURCE LOGOS & COLORS
// ════════════════════════════════════════════════════════════════

const STRAVA_COLOR = "#FC4C02";
const WHOOP_COLOR = "#44B4A6";

function StravaIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={STRAVA_COLOR}>
      <path d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169" />
    </svg>
  );
}

function WhoopIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" stroke={WHOOP_COLOR} strokeWidth="2.5" />
      <circle cx="12" cy="12" r="5" stroke={WHOOP_COLOR} strokeWidth="2" />
    </svg>
  );
}

function SourceBadgesDetail({ sources }: { sources?: ("strava" | "whoop")[] }) {
  if (!sources || sources.length === 0) return null;
  return (
    <span className="inline-flex items-center gap-1.5 border border-[#222] rounded-sm px-2 py-0.5 bg-[#111]">
      {sources.includes("strava") && (
        <span className="flex items-center gap-1">
          <StravaIcon size={12} />
          <span
            className="text-[0.55rem] font-bold uppercase tracking-[0.1em]"
            style={{ color: STRAVA_COLOR }}
          >
            Strava
          </span>
        </span>
      )}
      {sources.length > 1 && <span className="text-[#333]">+</span>}
      {sources.includes("whoop") && (
        <span className="flex items-center gap-1">
          <WhoopIcon size={12} />
          <span
            className="text-[0.55rem] font-bold uppercase tracking-[0.1em]"
            style={{ color: WHOOP_COLOR }}
          >
            Whoop
          </span>
        </span>
      )}
    </span>
  );
}

// ════════════════════════════════════════════════════════════════
// DATA COMPARISON (side-by-side Strava vs Whoop)
// ════════════════════════════════════════════════════════════════

interface ComparisonRow {
  label: string;
  stravaValue: string | null;
  whoopValue: string | null;
  unit: string;
}

function DataComparisonSection({ activity }: { activity: Activity }) {
  const wd = activity.whoopData;
  if (!wd || !activity.sources?.includes("strava")) return null;

  const rows: ComparisonRow[] = [];

  // Heart rate comparison
  if (activity.averageHeartrate || wd.averageHeartRate) {
    rows.push({
      label: "Avg Heart Rate",
      stravaValue: activity.averageHeartrate
        ? Math.round(activity.averageHeartrate).toString()
        : null,
      whoopValue: wd.averageHeartRate
        ? Math.round(wd.averageHeartRate).toString()
        : null,
      unit: "bpm",
    });
  }
  if (activity.maxHeartrate || wd.maxHeartRate) {
    rows.push({
      label: "Max Heart Rate",
      stravaValue: activity.maxHeartrate
        ? Math.round(activity.maxHeartrate).toString()
        : null,
      whoopValue: wd.maxHeartRate
        ? Math.round(wd.maxHeartRate).toString()
        : null,
      unit: "bpm",
    });
  }
  // Kilojoules
  if (activity.kilojoules || wd.kilojoules) {
    rows.push({
      label: "Energy",
      stravaValue: activity.kilojoules
        ? Math.round(activity.kilojoules).toString()
        : null,
      whoopValue: wd.kilojoules ? Math.round(wd.kilojoules).toString() : null,
      unit: "kJ",
    });
  }
  // Distance
  if (activity.distance || wd.distanceMeters) {
    rows.push({
      label: "Distance",
      stravaValue: activity.distance ? fmtDist(activity.distance) : null,
      whoopValue: wd.distanceMeters ? fmtDist(wd.distanceMeters) : null,
      unit: fmtDistUnit(),
    });
  }
  // Elevation
  if (activity.totalElevationGain || wd.altitudeGainMeters) {
    rows.push({
      label: "Elevation Gain",
      stravaValue: activity.totalElevationGain
        ? fmtElev(activity.totalElevationGain)
        : null,
      whoopValue: wd.altitudeGainMeters ? fmtElev(wd.altitudeGainMeters) : null,
      unit: fmtElevUnit(),
    });
  }

  if (rows.length === 0) return null;

  return (
    <Section title="Source Comparison" icon="compare" color="#6ee6ff">
      <div className="border border-[#1e1e1e] rounded bg-[#111] overflow-hidden">
        {/* Header */}
        <div className="grid grid-cols-[1fr_90px_90px] gap-px px-3 py-2 bg-[#0d0d0d] border-b border-[#1a1a1a]">
          <span className="text-[0.6rem] font-bold uppercase tracking-[0.12em] text-[#666]">
            Metric
          </span>
          <span
            className="text-[0.6rem] font-bold uppercase tracking-[0.12em] text-center"
            style={{ color: STRAVA_COLOR }}
          >
            <span className="flex items-center justify-center gap-1">
              <StravaIcon size={10} /> Strava
            </span>
          </span>
          <span
            className="text-[0.6rem] font-bold uppercase tracking-[0.12em] text-center"
            style={{ color: WHOOP_COLOR }}
          >
            <span className="flex items-center justify-center gap-1">
              <WhoopIcon size={10} /> Whoop
            </span>
          </span>
        </div>
        {/* Rows */}
        {rows.map((r) => (
          <div
            key={r.label}
            className="grid grid-cols-[1fr_90px_90px] gap-px px-3 py-2 border-b border-[#1a1a1a] last:border-b-0"
          >
            <span className="text-[0.72rem] text-[#aaa]">{r.label}</span>
            <span
              className="text-center font-display text-[0.78rem] font-semibold"
              style={{ color: r.stravaValue ? STRAVA_COLOR : "#333" }}
            >
              {r.stravaValue ?? "—"}
              {r.stravaValue && (
                <span className="font-sans text-[0.55rem] text-[#777] ml-0.5">
                  {r.unit}
                </span>
              )}
            </span>
            <span
              className="text-center font-display text-[0.78rem] font-semibold"
              style={{ color: r.whoopValue ? WHOOP_COLOR : "#333" }}
            >
              {r.whoopValue ?? "—"}
              {r.whoopValue && (
                <span className="font-sans text-[0.55rem] text-[#777] ml-0.5">
                  {r.unit}
                </span>
              )}
            </span>
          </div>
        ))}
      </div>
    </Section>
  );
}

// ════════════════════════════════════════════════════════════════
// WHOOP EXCLUSIVE DATA
// ════════════════════════════════════════════════════════════════

function WhoopExclusiveSection({ whoopData }: { whoopData: WhoopData }) {
  const zd = whoopData.zoneDurations;
  const totalMs = zd ? Object.values(zd).reduce((s, v) => s + v, 0) : 0;

  const zones =
    zd && totalMs > 0
      ? [
          { label: "Zone 0–1", ms: zd.zone0 + zd.zone1, color: "#2d4a2d" },
          { label: "Zone 2", ms: zd.zone2, color: "#38a56e" },
          { label: "Zone 3", ms: zd.zone3, color: "#d49040" },
          { label: "Zone 4", ms: zd.zone4, color: "#e05555" },
          { label: "Zone 5", ms: zd.zone5, color: "#a855f7" },
        ]
      : null;

  return (
    <Section title="Whoop Data" icon="hr" color={WHOOP_COLOR}>
      <div className="border border-[#1a2a28] rounded bg-[#0d1514] overflow-hidden">
        {/* Strain + % recorded */}
        <div className="grid grid-cols-2 gap-px">
          {whoopData.strain != null && (
            <div className="bg-[#111] px-3 py-2.5 text-center">
              <p
                className="text-[0.55rem] font-bold uppercase tracking-[0.12em]"
                style={{ color: WHOOP_COLOR }}
              >
                Strain
              </p>
              <p className="font-display text-xl font-bold text-chalk mt-0.5">
                {whoopData.strain.toFixed(1)}
              </p>
            </div>
          )}
          {whoopData.percentRecorded != null && (
            <div className="bg-[#111] px-3 py-2.5 text-center">
              <p
                className="text-[0.55rem] font-bold uppercase tracking-[0.12em]"
                style={{ color: WHOOP_COLOR }}
              >
                Recorded
              </p>
              <p className="font-display text-xl font-bold text-chalk mt-0.5">
                {Math.round(whoopData.percentRecorded)}%
              </p>
            </div>
          )}
        </div>

        {/* HR Zone distribution */}
        {zones && (
          <div className="px-3 py-3 border-t border-[#1a2a28]">
            <p
              className="text-[0.6rem] font-bold uppercase tracking-[0.12em] mb-2"
              style={{ color: WHOOP_COLOR }}
            >
              HR Zone Distribution
            </p>
            {/* Zone bar */}
            <div className="flex h-2.5 rounded-sm overflow-hidden gap-px mb-2">
              {zones.map((z, i) => {
                const pct = (z.ms / totalMs) * 100;
                return pct > 0 ? (
                  <div
                    key={i}
                    style={{ width: `${pct}%`, background: z.color }}
                    className="h-full rounded-sm"
                  />
                ) : null;
              })}
            </div>
            {/* Zone labels */}
            <div className="grid grid-cols-5 gap-1">
              {zones.map((z) => {
                const mins = Math.round(z.ms / 60000);
                const pct = Math.round((z.ms / totalMs) * 100);
                return (
                  <div key={z.label} className="text-center">
                    <div
                      className="w-2 h-2 rounded-sm mx-auto mb-0.5"
                      style={{ background: z.color }}
                    />
                    <p className="text-[0.5rem] font-bold text-[#888]">
                      {z.label}
                    </p>
                    <p className="text-[0.6rem] font-semibold text-chalk">
                      {mins}m
                    </p>
                    <p className="text-[0.5rem] text-[#666]">{pct}%</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Section>
  );
}

// ════════════════════════════════════════════════════════════════
// RIDE TYPE BADGE
// ════════════════════════════════════════════════════════════════

const RIDE_TYPE_COLORS: Record<
  string,
  { text: string; bg: string; border: string }
> = {
  recovery: { text: "#3a5a3a", bg: "#0d1a0d", border: "#1a2e1a" },
  endurance: { text: "#4ade80", bg: "#0a1a10", border: "#1a3020" },
  tempo: { text: "#f0a050", bg: "#1a1208", border: "#302210" },
  threshold: { text: "#ff6b6b", bg: "#1a0a0a", border: "#301515" },
  race: { text: "#c060ff", bg: "#140a1a", border: "#2a1535" },
  unknown: { text: "#888", bg: "#111", border: "#222" },
};

function RideTypeBadge({ type, label }: { type: string; label: string }) {
  const c = RIDE_TYPE_COLORS[type] || RIDE_TYPE_COLORS.unknown;
  return (
    <span
      className="inline-flex items-center gap-1 font-display text-[0.65rem] font-bold tracking-[0.14em] uppercase px-2.5 py-0.5 rounded-sm border"
      style={{ color: c.text, background: c.bg, borderColor: c.border }}
    >
      {label}
    </span>
  );
}

// ════════════════════════════════════════════════════════════════
// SPORT BADGE
// ════════════════════════════════════════════════════════════════

const SPORT_BADGE_COLORS: Record<string, { text: string; border: string }> = {
  MountainBikeRide: { text: "#8b6e4e", border: "#3a2e22" },
  EMountainBikeRide: { text: "#8b6e4e", border: "#3a2e22" },
  GravelRide: { text: "#7a8b6e", border: "#2e3a22" },
  VirtualRide: { text: "#6e7a8b", border: "#222e3a" },
  EBikeRide: { text: "#8b6e8b", border: "#3a223a" },
};

function SportBadge({ sportType }: { sportType: string }) {
  const c = SPORT_BADGE_COLORS[sportType] || {
    text: "#6a6a6a",
    border: "#222",
  };
  return (
    <span
      className="inline-flex items-center gap-1 text-[0.6rem] font-bold tracking-[0.1em] uppercase border rounded-sm px-1.5 py-0.5 bg-[#111]"
      style={{ color: c.text, borderColor: c.border }}
    >
      {sportLabel(sportType)}
    </span>
  );
}

// ════════════════════════════════════════════════════════════════
// TAG PILLS
// ════════════════════════════════════════════════════════════════

function TagPills({ tags }: { tags: RideTag[] }) {
  if (tags.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5 mt-3">
      {tags.map((t) => (
        <span
          key={t.label}
          className="inline-flex items-center gap-1 text-[0.58rem] font-bold tracking-[0.08em] uppercase px-2 py-0.5 rounded-sm border"
          style={{
            color: t.color,
            borderColor: t.color + "22",
            background: t.color + "0d",
          }}
        >
          {t.label}
        </span>
      ))}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// KEY METRICS STRIP
// ════════════════════════════════════════════════════════════════

function KeyStrip({ activity }: { activity: Activity }) {
  const cells = [
    {
      label: "Distance",
      value: fmtDist(activity.distance),
      unit: fmtDistUnit(),
      color: "#6ee6ff",
    },
    {
      label: "Moving Time",
      value: fmtDur(activity.movingTime),
      unit: "",
      color: "#f3f3f3",
    },
    {
      label: "Elevation",
      value: fmtElev(activity.totalElevationGain),
      unit: fmtElevUnit(),
      color: "#f3f3f3",
    },
    {
      label: "Avg Speed",
      value: activity.averageSpeed ? fmtSpeed(activity.averageSpeed) : "—",
      unit: fmtSpeedUnit(),
      color: "#f3f3f3",
    },
  ];
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-[#1a1a1a] rounded overflow-hidden mt-4">
      {cells.map((c) => (
        <div key={c.label} className="bg-[#111] px-3 py-2.5 text-center">
          <p className="text-[0.55rem] font-bold uppercase tracking-[0.14em] text-[#888]">
            {c.label}
          </p>
          <p
            className="font-display text-xl font-bold leading-tight mt-0.5"
            style={{ color: c.color }}
          >
            {c.value}
            {c.unit && (
              <span className="font-sans text-[0.6rem] font-medium text-[#666] ml-0.5">
                {c.unit}
              </span>
            )}
          </p>
        </div>
      ))}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// INTENSITY PROFILE
// ════════════════════════════════════════════════════════════════

const ZONE_DEFS = [
  { key: "recovery", label: "Recovery", bg: "#2d4a2d", min: 0, max: 0.55 },
  { key: "endurance", label: "Endurance", bg: "#38a56e", min: 0.55, max: 0.75 },
  { key: "tempo", label: "Tempo", bg: "#d49040", min: 0.75, max: 0.85 },
  { key: "threshold", label: "Threshold", bg: "#e05555", min: 0.85, max: 0.95 },
  { key: "race", label: "Race", bg: "#a855f7", min: 0.95, max: 1.2 },
];

function IntensityProfile({ analysis }: { analysis: Analysis }) {
  if (analysis.intensityFactor == null && analysis.tss == null) return null;

  const iif = analysis.intensityFactor;
  let activeZone = "endurance";
  if (iif != null) {
    if (iif < 0.55) activeZone = "recovery";
    else if (iif < 0.75) activeZone = "endurance";
    else if (iif < 0.85) activeZone = "tempo";
    else if (iif < 0.95) activeZone = "threshold";
    else activeZone = "race";
  }

  // Marker position
  let markerPct = 50;
  if (iif != null) {
    const z =
      ZONE_DEFS.find((z) => iif >= z.min && iif < z.max) ??
      ZONE_DEFS[ZONE_DEFS.length - 1];
    const idx = ZONE_DEFS.indexOf(z);
    const ratio = (iif - z.min) / (z.max - z.min);
    markerPct = Math.min(Math.max(idx * 20 + ratio * 20, 2), 98);
  }

  const metrics = [
    analysis.intensityFactor != null && {
      label: <Tip term="IF">Intensity Factor</Tip>,
      value: analysis.intensityFactor.toFixed(2),
      unit: "",
    },
    analysis.tss != null && {
      label: <Tip term="TSS">Training Stress</Tip>,
      value: `${analysis.tss}`,
      unit: "TSS",
    },
    analysis.normalizedPower != null && {
      label: <Tip term="NP">Normalized Power</Tip>,
      value: `${analysis.normalizedPower}`,
      unit: "w",
    },
    analysis.estimatedFtp != null && {
      label: <Tip term="FTP">Est. FTP</Tip>,
      value: `${analysis.estimatedFtp}`,
      unit: "w",
    },
  ].filter(Boolean) as {
    label: React.ReactNode;
    value: string;
    unit: string;
  }[];

  return (
    <Section title="Intensity Profile" icon="intensity" color="#f0a050">
      <div className="relative mb-3">
        <div className="flex gap-1 h-9">
          {ZONE_DEFS.map((z) => (
            <div
              key={z.key}
              className={`flex-1 flex items-center justify-center rounded transition-transform duration-200 ${activeZone === z.key ? "scale-y-110 shadow-[0_0_12px_rgba(255,255,255,0.15)] z-[2]" : ""}`}
              style={{ background: z.bg }}
            >
              <span
                className={`text-[0.5rem] font-bold tracking-[0.1em] uppercase ${activeZone === z.key ? "text-black/70" : "text-black/50"}`}
              >
                {z.label}
              </span>
            </div>
          ))}
        </div>
        {iif != null && (
          <div
            className="absolute -top-1.5 z-[3] transition-all duration-500"
            style={{ left: `${markerPct}%` }}
          >
            <div className="w-0.5 h-11 bg-chalk rounded-sm relative">
              <div className="absolute -top-1 -left-1 w-2.5 h-2.5 bg-chalk rounded-full" />
            </div>
          </div>
        )}
      </div>
      {metrics.length > 0 && (
        <div className="grid grid-cols-3 gap-px bg-[#1a1a1a] rounded overflow-hidden">
          {metrics.map((m, i) => (
            <div key={i} className="bg-[#111] px-2.5 py-2 text-center">
              <p className="text-[0.65rem] font-bold uppercase tracking-[0.1em] text-[#999]">
                {m.label}
              </p>
              <p className="font-display text-[0.95rem] font-semibold text-chalk mt-0.5">
                {m.value}
                {m.unit && (
                  <span className="font-sans text-[0.6rem] text-[#777] ml-0.5">
                    {m.unit}
                  </span>
                )}
              </p>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

// ════════════════════════════════════════════════════════════════
// COMPARISONS
// ════════════════════════════════════════════════════════════════

function CompareSection({
  comparisons,
}: {
  comparisons: ActivityComparison[];
}) {
  if (comparisons.length === 0) return null;
  return (
    <Section title="How You Compare" icon="compare" color="#6ee6ff">
      <div className="flex flex-col gap-2">
        {comparisons.map((c) => {
          const isUp = c.pctDiff > 0;
          const diffColor =
            c.type === "hr"
              ? isUp
                ? "#f0a050"
                : "#4ade80"
              : isUp
                ? "#4ade80"
                : c.pctDiff < -10
                  ? "#f0a050"
                  : "#888";
          const maxVal = Math.max(c.thisRide, c.yourAvg) * 1.15;
          const fillPct = maxVal > 0 ? (c.thisRide / maxVal) * 100 : 0;
          const avgPct = maxVal > 0 ? (c.yourAvg / maxVal) * 100 : 0;
          return (
            <div
              key={c.label}
              className="bg-[#111] border border-[#1e1e1e] rounded px-3 py-2.5"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[0.7rem] font-semibold text-[#999] uppercase tracking-[0.1em]">
                  {c.label}
                </span>
                <span
                  className="font-display text-[0.7rem] font-bold"
                  style={{ color: diffColor }}
                >
                  {isUp ? "+" : ""}
                  {c.pctDiff}%
                </span>
              </div>
              <div className="relative h-1.5 bg-[#1a1a1a] rounded-sm">
                <div
                  className="absolute top-0 left-0 h-full rounded-sm transition-all duration-500"
                  style={{
                    width: `${fillPct}%`,
                    background: isUp ? "#6ee6ff" : "#555",
                  }}
                />
                <div
                  className="absolute -top-0.5 w-0.5 h-2.5 bg-[#444] rounded-sm z-[2]"
                  style={{ left: `${avgPct}%` }}
                />
              </div>
              <div className="flex justify-between mt-1">
                <span className="text-[0.6rem] text-[#999]">
                  <strong className="text-[#ccc] font-display font-semibold">
                    {c.thisRide}
                  </strong>{" "}
                  {c.unit} this ride
                </span>
                <span className="text-[0.6rem] text-[#888]">
                  {c.yourAvg} {c.unit} avg
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

// ════════════════════════════════════════════════════════════════
// FITNESS IMPACT
// ════════════════════════════════════════════════════════════════

function FitnessImpactSection({ impact }: { impact: FitnessImpact }) {
  const items = [
    {
      label: <Tip term="CTL">Fitness (CTL)</Tip>,
      key: "ctl",
      before: impact.ctlBefore,
      after: impact.ctlAfter,
      upIsGood: true,
    },
    {
      label: <Tip term="ATL">Fatigue (ATL)</Tip>,
      key: "atl",
      before: impact.atlBefore,
      after: impact.atlAfter,
      upIsGood: false,
    },
    {
      label: <Tip term="TSB">Form (TSB)</Tip>,
      key: "tsb",
      before: impact.tsbBefore,
      after: impact.tsbAfter,
      upIsGood: true,
    },
  ];
  return (
    <Section title="Ride Impact" icon="impact" color="#4ade80">
      <div className="grid grid-cols-3 max-sm:grid-cols-1 gap-2">
        {items.map((item) => {
          const k = item.key;
          const delta = Math.round((item.after - item.before) * 10) / 10;
          const isUp = delta > 0;
          const color = item.upIsGood
            ? isUp
              ? "#4ade80"
              : "#f0a050"
            : isUp
              ? "#f0a050"
              : "#4ade80";
          const arrow = isUp ? "▲" : delta < 0 ? "▼" : "—";
          return (
            <div
              key={k}
              className="bg-[#111] border border-[#1e1e1e] rounded p-2.5 text-center"
            >
              <p className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-[#999]">
                {item.label}
              </p>
              <p className="font-display text-[0.85rem] font-semibold text-[#888] mt-0.5">
                {item.before.toFixed(1)}
              </p>
              <p className="text-[0.65rem] text-[#666] my-0.5">{arrow}</p>
              <p
                className="font-display text-base font-bold mt-0.5"
                style={{ color }}
              >
                {item.after.toFixed(1)}
              </p>
              <p className="text-[0.6rem] font-bold mt-0.5" style={{ color }}>
                {isUp ? "+" : ""}
                {delta.toFixed(1)}
              </p>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

// ════════════════════════════════════════════════════════════════
// INSIGHTS
// ════════════════════════════════════════════════════════════════

const INSIGHT_ICON_SVG: Record<string, React.ReactNode> = {
  positive: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
      <polyline points="16 7 22 7 22 13" />
    </svg>
  ),
  improvement: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  ),
  neutral: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </svg>
  ),
};
const INSIGHT_COLORS: Record<
  string,
  { bg: string; text: string; border: string }
> = {
  positive: { bg: "#0f1a1d", text: "#6ee6ff", border: "#6ee6ff" },
  improvement: { bg: "#1a1208", text: "#f0a050", border: "#f0a050" },
  neutral: { bg: "#161616", text: "#555", border: "#333" },
};

function InsightsSection({ insights }: { insights: ActivityInsight[] }) {
  if (insights.length === 0) return null;
  return (
    <Section title="Cadiv Analysis" icon="insights" color="#c060ff">
      <div className="flex flex-col gap-2">
        {insights.map((ins, i) => {
          const c = INSIGHT_COLORS[ins.type] || INSIGHT_COLORS.neutral;
          return (
            <div
              key={i}
              className="border border-[#1e1e1e] rounded bg-[#111] px-3 py-2.5 flex gap-2.5 items-start transition-colors hover:bg-[#141414]"
              style={{ borderLeftWidth: 2, borderLeftColor: c.border }}
            >
              <div
                className="flex-shrink-0 w-[22px] h-[22px] rounded flex items-center justify-center mt-0.5"
                style={{ background: c.bg, color: c.text }}
              >
                <div className="w-3 h-3">
                  {INSIGHT_ICON_SVG[ins.type] || INSIGHT_ICON_SVG.neutral}
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[0.78rem] font-bold text-[#e0e0e0] leading-tight">
                  {ins.title}
                </p>
                <p className="text-[0.68rem] text-[#999] leading-relaxed mt-0.5">
                  {ins.body}
                </p>
              </div>
              {ins.metric && (
                <span
                  className="flex-shrink-0 font-display text-[0.72rem] font-semibold pt-0.5"
                  style={{ color: c.text }}
                >
                  {ins.metric}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </Section>
  );
}

// ════════════════════════════════════════════════════════════════
// METRIC GRID
// ════════════════════════════════════════════════════════════════

interface MetricItem {
  label: string;
  value: string;
  unit: string;
  highlight?: boolean;
}

function MetricGrid({ metrics }: { metrics: MetricItem[] }) {
  return (
    <div className="grid grid-cols-2 gap-px bg-[#1a1a1a] rounded overflow-hidden">
      {metrics.map((m) => (
        <div key={m.label} className="bg-[#111] px-3 py-2.5">
          <p className="text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-[#888] leading-none">
            {m.label}
          </p>
          <p
            className={`mt-1 font-display text-base font-semibold leading-tight ${m.highlight ? "text-[#6ee6ff]" : "text-chalk"}`}
          >
            {m.value}
            {m.unit && (
              <span className="font-sans text-[0.6rem] font-medium text-[#777] ml-0.5">
                {m.unit}
              </span>
            )}
          </p>
        </div>
      ))}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// EFFICIENCY
// ════════════════════════════════════════════════════════════════

function EfficiencySection({ analysis }: { analysis: Analysis }) {
  const eff = analysis.efficiency;
  if (!eff || eff.powerToHr == null) return null;

  const rows: { label: string; value: string; color?: string }[] = [
    { label: "Power : HR Ratio", value: `${eff.powerToHr.toFixed(2)} w/bpm` },
  ];
  if (eff.recentAvgPowerToHr != null)
    rows.push({
      label: "Your Recent Avg",
      value: `${eff.recentAvgPowerToHr.toFixed(2)} w/bpm`,
    });
  if (eff.pctDiff != null) {
    const color =
      eff.pctDiff > 0 ? "#4ade80" : eff.pctDiff < -5 ? "#f0a050" : "#888";
    rows.push({
      label: "vs Recent",
      value: `${eff.pctDiff > 0 ? "+" : ""}${eff.pctDiff}%`,
      color,
    });
  }
  rows.push({
    label: "Moving Ratio",
    value: `${Math.round(analysis.movingRatio * 100)}%`,
  });

  return (
    <Section title="Efficiency" icon="efficiency" color="#f0a050">
      <div className="bg-[#111] border border-[#1e1e1e] rounded p-3">
        {rows.map((r, i) => (
          <div
            key={r.label}
            className={`flex items-center justify-between py-1.5 ${i > 0 ? "border-t border-[#1a1a1a]" : ""}`}
          >
            <span className="text-[0.72rem] text-[#aaa]">{r.label}</span>
            <span
              className="font-display text-[0.85rem] font-semibold"
              style={{ color: r.color || "#e0e0e0" }}
            >
              {r.value}
            </span>
          </div>
        ))}
      </div>
    </Section>
  );
}

// ════════════════════════════════════════════════════════════════
// WEEK CONTEXT
// ════════════════════════════════════════════════════════════════

function WeekContextSection({ wc }: { wc: WeekContext }) {
  return (
    <Section title="This Week" icon="week" color="#c060ff">
      <div className="grid grid-cols-3 gap-px bg-[#1a1a1a] rounded overflow-hidden">
        <div className="bg-[#111] px-3 py-2 text-center">
          <p className="text-[0.55rem] font-bold uppercase tracking-[0.12em] text-[#888]">
            Rides
          </p>
          <p className="font-display text-base font-bold text-chalk mt-0.5">
            {wc.ridesThisWeek}
          </p>
        </div>
        <div className="bg-[#111] px-3 py-2 text-center">
          <p className="text-[0.55rem] font-bold uppercase tracking-[0.12em] text-[#888]">
            Week TSS
          </p>
          <p className="font-display text-base font-bold text-chalk mt-0.5">
            {wc.tssThisWeek}
          </p>
        </div>
        <div className="bg-[#111] px-3 py-2 text-center">
          <p className="text-[0.55rem] font-bold uppercase tracking-[0.12em] text-[#888]">
            Hours
          </p>
          <p className="font-display text-base font-bold text-chalk mt-0.5">
            {wc.hoursThisWeek}
            <span className="font-sans text-[0.6rem] text-[#666] ml-0.5">
              h
            </span>
          </p>
        </div>
      </div>
    </Section>
  );
}

// ════════════════════════════════════════════════════════════════
// DETAILS LIST
// ════════════════════════════════════════════════════════════════

function DetailsList({ activity }: { activity: Activity }) {
  const rows: { label: string; value: string; html?: boolean }[] = [
    { label: "Sport Type", value: sportLabel(activity.sportType) },
    { label: "Date", value: fmtFullDate(new Date(activity.startDateLocal)) },
  ];
  if (activity.timezone)
    rows.push({ label: "Timezone", value: activity.timezone });
  if (activity.deviceName)
    rows.push({ label: "Device", value: activity.deviceName });
  if (activity.gearId) rows.push({ label: "Gear ID", value: activity.gearId });
  rows.push({ label: "Moving Time", value: fmtDur(activity.movingTime) });
  rows.push({ label: "Elapsed Time", value: fmtDur(activity.elapsedTime) });
  if (activity.averageTemp != null)
    rows.push({
      label: "Avg Temperature",
      value: `${Math.round(activity.averageTemp)}°C`,
    });
  rows.push({ label: "Trainer", value: activity.trainer ? "Yes" : "No" });
  rows.push({ label: "Commute", value: activity.commute ? "Yes" : "No" });
  if (activity.stravaId)
    rows.push({
      label: "Strava Activity",
      value: `<a href="https://www.strava.com/activities/${activity.stravaId}" target="_blank" rel="noopener" class="text-glow hover:underline">${activity.stravaId}</a>`,
      html: true,
    });
  if (activity.whoopData?.whoopId)
    rows.push({
      label: "Whoop Workout",
      value: `<a href="https://app.whoop.com/workout/${activity.whoopData.whoopId}" target="_blank" rel="noopener" style="color:#44B4A6" class="hover:underline">${activity.whoopData.whoopId}</a>`,
      html: true,
    });

  return (
    <Section title="Details" icon="details" color="#888">
      <div className="border border-[#1e1e1e] rounded bg-[#111] overflow-hidden">
        {rows.map((r) => (
          <div
            key={r.label}
            className="flex items-center justify-between px-3 py-2 border-b border-[#1a1a1a] last:border-b-0"
          >
            <span className="text-[0.72rem] text-[#aaa]">{r.label}</span>
            {r.html ? (
              <span
                className="text-[0.75rem] font-semibold text-[#e0e0e0]"
                dangerouslySetInnerHTML={{ __html: r.value }}
              />
            ) : (
              <span className="text-[0.75rem] font-semibold text-[#e0e0e0]">
                {r.value}
              </span>
            )}
          </div>
        ))}
      </div>
    </Section>
  );
}

// ════════════════════════════════════════════════════════════════
// SECTION WRAPPER
// ════════════════════════════════════════════════════════════════

const SECTION_ICONS: Record<string, React.ReactNode> = {
  intensity: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
    </svg>
  ),
  compare: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M16 6l2 2-2 2M8 18l-2-2 2-2M3 12h18"
      />
    </svg>
  ),
  impact: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M22 12h-4l-3 9L9 3l-3 9H2"
      />
    </svg>
  ),
  insights: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4M12 8h.01" />
    </svg>
  ),
  overview: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18M9 21V9" />
    </svg>
  ),
  power: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
    </svg>
  ),
  hr: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M20.42 4.58a5.4 5.4 0 00-7.65 0L12 5.36l-.77-.78a5.4 5.4 0 00-7.65 7.65l.77.77L12 20.64l7.65-7.64.77-.77a5.4 5.4 0 000-7.65z" />
    </svg>
  ),
  speed: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  ),
  elevation: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M8 3v3a2 2 0 01-2 2H3m18 0h-3a2 2 0 01-2-2V3m0 18v-3a2 2 0 012-2h3M3 16h3a2 2 0 012 2v3" />
    </svg>
  ),
  efficiency: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 14h4v7H4zM10 9h4v12h-4zM16 4h4v17h-4z"
      />
    </svg>
  ),
  week: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  ),
  details: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4M12 8h.01" />
    </svg>
  ),
  weather: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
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
};

function Section({
  title,
  icon,
  color,
  children,
}: {
  title: string;
  icon: string;
  color: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-6">
      <h2 className="flex items-center gap-1.5 font-display text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-[#777] mb-2">
        <span className="w-4 h-4 flex-shrink-0" style={{ color }}>
          {SECTION_ICONS[icon]}
        </span>
        {title}
      </h2>
      {children}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// COACH FEEDBACK
// ════════════════════════════════════════════════════════════════

const COACH_MOOD: Record<
  string,
  { color: string; bg: string; border: string; emoji: string; label: string }
> = {
  fired_up: {
    color: "#ff4d1f",
    bg: "bg-[#1a0f09]",
    border: "border-[#3a1a0f]",
    emoji: "🔥",
    label: "Fired Up",
  },
  proud: {
    color: "#4ade80",
    bg: "bg-[#0a1a0f]",
    border: "border-[#1a3a1a]",
    emoji: "💪",
    label: "Proud",
  },
  tough_love: {
    color: "#ff6b6b",
    bg: "bg-[#1a0a0a]",
    border: "border-[#3a1a1a]",
    emoji: "⚡",
    label: "Real Talk",
  },
  chill: {
    color: "#6ee6ff",
    bg: "bg-[#0a1215]",
    border: "border-[#0e2a30]",
    emoji: "😎",
    label: "Chill",
  },
  serious: {
    color: "#f0a050",
    bg: "bg-[#150f07]",
    border: "border-[#2a2215]",
    emoji: "📊",
    label: "Serious",
  },
  celebratory: {
    color: "#c060ff",
    bg: "bg-[#150a1a]",
    border: "border-[#2a1a3a]",
    emoji: "🎉",
    label: "Hype",
  },
};

function CoachFeedback({
  msg,
}: {
  msg: { title: string; body: string; mood: string };
}) {
  const m = COACH_MOOD[msg.mood] || COACH_MOOD.serious;

  return (
    <div className={`mt-5 border rounded overflow-hidden ${m.bg} ${m.border}`}>
      <div className="px-5 py-4">
        <div className="flex items-center gap-2.5 mb-2.5">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg"
            style={{
              background: m.color + "18",
              border: `1px solid ${m.color}33`,
            }}
          >
            {m.emoji}
          </div>
          <div>
            <p
              className="text-[0.65rem] font-bold uppercase tracking-[0.12em]"
              style={{ color: m.color }}
            >
              Coach Says
            </p>
            <h3 className="text-[0.88rem] font-bold text-chalk leading-tight">
              {msg.title}
            </h3>
          </div>
        </div>
        <p className="text-[0.78rem] text-[#bbb] leading-relaxed whitespace-pre-line">
          {msg.body}
        </p>
      </div>
      <div
        className="px-5 py-2 border-t flex items-center justify-between"
        style={{ borderColor: m.color + "22" }}
      >
        <span className="text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-[#666]">
          Cadiv Coach · {m.label}
        </span>
        <a
          href="/app/coaching"
          className="text-[0.65rem] font-semibold uppercase tracking-[0.1em] transition hover:opacity-70"
          style={{ color: m.color }}
        >
          Full Coaching →
        </a>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// MAIN ACTIVITY PAGE
// ════════════════════════════════════════════════════════════════

export default function ActivityPage() {
  const [activity, setActivity] = useState<Activity | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [insightsData, setInsightsData] = useState<RiderXpInput | null>(null);
  const [weatherReport, setWeatherReport] = useState<RideWeatherReport | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    function tryLoad() {
      if (!(window as any).__cadivUser) return false;

      const parts = window.location.pathname.split("/");
      const id = parts[parts.length - 1] || "";
      if (!id) {
        setError(true);
        setLoading(false);
        return true;
      }

      Promise.all([
        fetch(`/api/activities/${id}`, { credentials: "include" }),
        fetch(`/api/insights/activity/${id}`, { credentials: "include" }),
        fetch("/api/insights", { credentials: "include" }),
      ])
        .then(async ([actRes, insRes, globalRes]) => {
          if (!actRes.ok) {
            setError(true);
            return;
          }
          const actData = await actRes.json();
          setActivity(actData.activity);
          document.title = `${actData.activity.name} | Cadiv`;

          if (insRes.ok) {
            const insData = await insRes.json();
            setAnalysis(insData.analysis);
          }
          if (globalRes.ok) {
            const gData = await globalRes.json();
            setInsightsData({
              estimatedFtp: gData.estimatedFtp,
              weeklyHours: gData.weeklyHours,
              weeklyDistance: gData.weeklyDistance,
              consistencyScore: gData.consistencyScore,
              fitnessScore: gData.fitnessScore,
              totalDistanceMiles: gData.totalDistanceMiles,
            });
          }
        })
        .catch(() => setError(true))
        .finally(() => setLoading(false));
      return true;
    }

    if (tryLoad()) return;
    const obs = new MutationObserver(() => {
      if (tryLoad()) obs.disconnect();
    });
    obs.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
    });
    return () => obs.disconnect();
  }, []);

  // Fetch coach feedback for this ride
  const [coachMsg, setCoachMsg] = useState<{
    title: string;
    body: string;
    mood: string;
  } | null>(null);

  useEffect(() => {
    if (!activity) return;
    fetch(`/api/coaching/feedback/${activity.id}`, {
      method: "POST",
      credentials: "include",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.message) setCoachMsg(d.message);
      })
      .catch(() => {});
  }, [activity]);

  // Fetch weather for this ride
  useEffect(() => {
    if (!activity) return;
    fetch(`/api/weather/activity/${activity.id}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.weather) setWeatherReport(d.weather);
      })
      .catch(() => {});
  }, [activity]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#2a2a2a] border-t-glow" />
      </div>
    );
  }

  if (error || !activity) {
    return (
      <div className="py-24 text-center">
        <p className="text-sm text-steel">Activity not found</p>
        <a
          href="/app/dash"
          className="mt-3 inline-block text-xs font-medium text-glow hover:underline"
        >
          Return to dashboard
        </a>
      </div>
    );
  }

  const a = activity;
  const an = analysis;

  // Build metric sections
  const primaryMetrics: MetricItem[] = [
    { label: "Elapsed Time", value: fmtDur(a.elapsedTime), unit: "" },
  ];
  if (a.calories)
    primaryMetrics.push({
      label: "Calories",
      value: Math.round(a.calories).toLocaleString(),
      unit: "cal",
    });
  if (a.kilojoules)
    primaryMetrics.push({
      label: "Energy",
      value: Math.round(a.kilojoules).toString(),
      unit: "kJ",
    });
  if (a.sufferScore)
    primaryMetrics.push({
      label: "Suffer Score",
      value: Math.round(a.sufferScore).toString(),
      unit: "",
    });
  if (a.achievementCount > 0)
    primaryMetrics.push({
      label: "Achievements",
      value: a.achievementCount.toString(),
      unit: "",
    });
  if (a.prCount > 0)
    primaryMetrics.push({
      label: "Personal Records",
      value: a.prCount.toString(),
      unit: "",
      highlight: true,
    });

  const powerMetrics: MetricItem[] = [];
  if (a.averageWatts) {
    powerMetrics.push({
      label: "Avg Power",
      value: Math.round(a.averageWatts).toString(),
      unit: "w",
      highlight: true,
    });
    if (a.weightedAverageWatts)
      powerMetrics.push({
        label: "Normalized Power",
        value: a.weightedAverageWatts.toString(),
        unit: "w",
        highlight: true,
      });
    if (a.maxWatts)
      powerMetrics.push({
        label: "Max Power",
        value: a.maxWatts.toString(),
        unit: "w",
      });
    if (a.kilojoules)
      powerMetrics.push({
        label: "Work",
        value: Math.round(a.kilojoules).toString(),
        unit: "kJ",
      });
    powerMetrics.push({
      label: "Power Meter",
      value: a.deviceWatts ? "Yes" : "Estimated",
      unit: "",
    });
  }

  const hrMetrics: MetricItem[] = [];
  if (a.hasHeartrate && a.averageHeartrate) {
    hrMetrics.push({
      label: "Avg Heart Rate",
      value: Math.round(a.averageHeartrate).toString(),
      unit: "bpm",
      highlight: true,
    });
    if (a.maxHeartrate)
      hrMetrics.push({
        label: "Max Heart Rate",
        value: Math.round(a.maxHeartrate).toString(),
        unit: "bpm",
      });
  }

  const speedMetrics: MetricItem[] = [];
  if (a.averageSpeed)
    speedMetrics.push({
      label: "Avg Speed",
      value: fmtSpeed(a.averageSpeed),
      unit: fmtSpeedUnit(),
    });
  if (a.maxSpeed)
    speedMetrics.push({
      label: "Max Speed",
      value: fmtSpeed(a.maxSpeed),
      unit: fmtSpeedUnit(),
    });
  if (a.averageCadence)
    speedMetrics.push({
      label: "Avg Cadence",
      value: Math.round(a.averageCadence).toString(),
      unit: "rpm",
    });

  const elevMetrics: MetricItem[] = [
    {
      label: "Total Gain",
      value: fmtElev(a.totalElevationGain),
      unit: fmtElevUnit(),
    },
  ];
  if (a.elevHigh != null)
    elevMetrics.push({
      label: "Max Elevation",
      value: fmtElev(a.elevHigh),
      unit: fmtElevUnit(),
    });
  if (a.elevLow != null)
    elevMetrics.push({
      label: "Min Elevation",
      value: fmtElev(a.elevLow),
      unit: fmtElevUnit(),
    });

  return (
    <div className="cadiv-fade-up">
      {/* Back nav */}
      <a
        href="/app/dash"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-steel transition hover:text-chalk mb-5"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-3.5 w-3.5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 19l-7-7 7-7"
          />
        </svg>
        Back to feed
      </a>

      {/* ═══ HERO WITH MAP BACKGROUND ═══ */}
      <div className="relative rounded overflow-hidden border border-[#1a1a1a] min-h-[520px]">
        {/* Map background */}
        {(a.mapSummaryPolyline || a.mapPolyline) && (
          <div className="absolute inset-0 z-0 opacity-[1] pointer-events-none">
            <RideMap
              polyline={(a.mapSummaryPolyline || a.mapPolyline)!}
              height={560}
              className="!rounded-none"
              strokeColor={
                an
                  ? (RIDE_TYPE_COLORS[an.rideType] || RIDE_TYPE_COLORS.unknown)
                      .text
                  : "#6ee6ff"
              }
            />
          </div>
        )}
        {/* Gradient overlay so text is readable */}
        <div className="absolute inset-0 z-[1] bg-gradient-to-t from-[#090909ee] via-[#090909a0] to-[#09090920] pointer-events-none" />

        {/* Hero content */}
        <div className="relative z-[2] px-10 pb-10 pt-24 max-md:px-6">
          <div className="flex items-end justify-between gap-8 max-md:flex-col-reverse max-md:gap-6">
            <div className="flex-1 min-w-0">
              {an && <RideTypeBadge type={an.rideType} label={an.rideLabel} />}
              <h1 className="font-display text-[2rem] font-bold text-chalk leading-tight mt-2 drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]">
                {a.name}
              </h1>
              <div className="flex flex-wrap items-center gap-2.5 mt-2">
                <p className="text-[0.8rem] text-[#aaa]">
                  {fmtFullDate(new Date(a.startDateLocal))}
                </p>
                <SourceBadgesDetail sources={a.sources} />
                <SportBadge sportType={a.sportType} />
                {a.prCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-[0.6rem] font-bold tracking-[0.08em] uppercase text-[#6ee6ff] border border-[#1a3a40] rounded-sm px-1.5 py-0.5 bg-[#0f1a1d]">
                    ★ {a.prCount} PR{a.prCount > 1 ? "s" : ""}
                  </span>
                )}
              </div>
              {a.description && (
                <p className="text-[0.8rem] text-[#aaa] mt-3">
                  {a.description}
                </p>
              )}
              {an && (
                <p className="text-[0.85rem] text-[#bbb] mt-3 leading-relaxed max-w-[560px]">
                  {an.rideDescription}
                </p>
              )}
              {an && <TagPills tags={an.tags} />}
            </div>
            <div className="flex-shrink-0 flex items-center max-md:self-end">
              {an && <RideScore score={an.performanceScore} />}
            </div>
          </div>
        </div>
      </div>

      {/* ═══ KEY METRICS ═══ */}
      <KeyStrip activity={a} />

      {/* ═══ XP BANNER ═══ */}
      <XpGainedBanner activity={a} insightsData={insightsData} />

      {/* ═══ COACH FEEDBACK ═══ */}
      {coachMsg && <CoachFeedback msg={coachMsg} />}

      {/* ═══ TWO COLUMN ═══ */}
      <div className="flex flex-col md:grid md:grid-cols-2 md:gap-6 mt-6">
        {/* LEFT */}
        <div>
          {an && <IntensityProfile analysis={an} />}
          {an && an.comparisons.length > 0 && (
            <CompareSection comparisons={an.comparisons} />
          )}
          {an && an.fitnessImpact && (
            <FitnessImpactSection impact={an.fitnessImpact} />
          )}
          {an && an.insights.length > 0 && (
            <InsightsSection insights={an.insights} />
          )}

          {/* Source comparison table (Strava vs Whoop side-by-side) */}
          {a.whoopData && <DataComparisonSection activity={a} />}

          {/* Whoop-exclusive data (strain, HR zones) */}
          {a.whoopData && <WhoopExclusiveSection whoopData={a.whoopData} />}
        </div>

        {/* RIGHT */}
        <div>
          <Section title="Overview" icon="overview" color="#6ee6ff">
            <MetricGrid metrics={primaryMetrics} />
          </Section>

          {powerMetrics.length > 0 && (
            <Section title="Power" icon="power" color="#f0a050">
              <MetricGrid metrics={powerMetrics} />
            </Section>
          )}

          {hrMetrics.length > 0 && (
            <Section title="Heart Rate" icon="hr" color="#ff6b6b">
              <MetricGrid metrics={hrMetrics} />
            </Section>
          )}

          <Section title="Speed & Cadence" icon="speed" color="#6ee6ff">
            <MetricGrid
              metrics={
                speedMetrics.length > 0
                  ? speedMetrics
                  : [{ label: "—", value: "—", unit: "" }]
              }
            />
          </Section>

          <Section title="Elevation" icon="elevation" color="#4ade80">
            <MetricGrid metrics={elevMetrics} />
          </Section>

          {an && <EfficiencySection analysis={an} />}

          {weatherReport && (
            <Section title="Weather" icon="weather" color="#f59e0b">
              <WeatherSection
                weather={weatherReport.weather}
                summary={weatherReport.summary}
              />
            </Section>
          )}

          {an && an.weekContext && <WeekContextSection wc={an.weekContext} />}
          <DetailsList activity={a} />
        </div>
      </div>
    </div>
  );
}
