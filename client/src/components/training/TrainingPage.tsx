import { useEffect, useRef, useState } from "react";
import {
  LEVELS,
  computeRiderXp,
  getNextLevel,
  getNextLevelRequirements,
  getRiderLevel,
  type RiderXpInput,
} from "../../lib/levels";
import type { ForecastReport } from "../../lib/types";
import { Tip } from "../shared/Tooltip";
import { ForecastPanel } from "../shared/WeatherBadge";

// ════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════

interface TrainingLoad {
  date: string;
  tss: number;
  ctl: number;
  atl: number;
  tsb: number;
}

interface WeekSummary {
  weekStart: string;
  rides: number;
  hours: number;
  distanceMiles: number;
  elevationFt: number;
  tss: number;
  avgPower: number | null;
}

interface ZoneDistribution {
  recovery: number;
  endurance: number;
  tempo: number;
  threshold: number;
  vo2max: number;
  totalClassified: number;
}

interface Insight {
  title: string;
  body: string;
  priority: "high" | "medium" | "low";
  category: string;
  metric?: string;
}

interface Recommendation {
  type: "ride" | "rest" | "focus" | "warning";
  title: string;
  body: string;
}

interface NutritionSnapshot {
  dailyCalorieTarget: number;
  caloriesEaten: number;
  caloriesBurned: number;
  remaining: number;
  proteinGrams: number;
  carbGrams: number;
  fatGrams: number;
  proteinTarget: number | null;
  carbTarget: number | null;
  fatTarget: number | null;
  mealsLogged: number;
  weekAvgCalories: number;
  weekDaysLogged: number;
  weekAdherence: number | null;
  goalLabel: string;
}

interface InsightsData {
  totalRides: number;
  fitnessScore: number;
  fatigueScore: number;
  formScore: number;
  estimatedFtp: number | null;
  consistencyScore: number;
  recoveryStatus: string;
  fitnessTrend: string;
  zoneDistribution: ZoneDistribution | null;
  recommendations: Recommendation[];
  insights: Insight[];
  loadTrend: TrainingLoad[];
  weeklyProgression: WeekSummary[];
  trainingAgeDays: number;
  totalDistanceMiles: number;
  totalElevationFt: number;
  totalHours: number;
  avgRideDurationMin: number;
  longestRecentRideMiles: number;
  bestRecentPower: number | null;
  weeklyLoadRampPct: number | null;
  avgHrEfficiency: number | null;
  peakHrEfficiency: number | null;
  weeklyHours: number;
  weeklyDistance: number;
  weeklyElevation: number;
  nutritionSnapshot?: NutritionSnapshot;
}

interface StatsData {
  thisWeek: {
    rides: number;
    distance: number;
    time: number;
    elevation: number;
    avgPower: number | null;
    avgHr: number | null;
    energy: number;
  };
  allTime: {
    rides: number;
    distance: number;
    time: number;
    elevation: number;
    energy: number;
    longestRide?: number;
    bestPower?: number;
    bestNp?: number;
  };
  weeklyTrend: {
    weekStart: string;
    rides: number;
    distance: number;
    time: number;
    elevation: number;
  }[];
}

// Levels system imported from ../../lib/levels

function toXpInput(d: InsightsData): RiderXpInput {
  return {
    estimatedFtp: d.estimatedFtp,
    weeklyHours: d.weeklyHours,
    weeklyDistance: d.weeklyDistance,
    consistencyScore: d.consistencyScore,
    fitnessScore: d.fitnessScore,
    totalDistanceMiles: d.totalDistanceMiles,
  };
}

// ════════════════════════════════════════════════════════════════
// FORMATTING
// ════════════════════════════════════════════════════════════════

function fmtDist(m: number): string {
  const mi = m / 1609.344;
  return mi < 100 ? mi.toFixed(1) : Math.round(mi).toString();
}
function fmtElev(m: number): string {
  return Math.round(m * 3.28084).toLocaleString();
}
function fmtHours(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
function fmtNum(n: number): string {
  return n.toLocaleString();
}

// ════════════════════════════════════════════════════════════════
// CANVAS HELPERS
// ════════════════════════════════════════════════════════════════

function setupCanvas(
  canvas: HTMLCanvasElement,
): { ctx: CanvasRenderingContext2D; w: number; h: number } | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  ctx.scale(dpr, dpr);
  return { ctx, w: rect.width, h: rect.height };
}

// ════════════════════════════════════════════════════════════════
// RIDER LEVEL HERO
// ════════════════════════════════════════════════════════════════

function RiderLevelHero({ data }: { data: InsightsData }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inp = toXpInput(data);
  const xp = computeRiderXp(inp);
  const level = getRiderLevel(xp);
  const next = getNextLevel(xp);
  const pct = next ? ((xp - level.min) / (next.min - level.min)) * 100 : 100;
  const requirements = getNextLevelRequirements(inp);
  const metCount = requirements.filter((r) => r.met).length;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const r = setupCanvas(canvas);
    if (!r) return;
    const { ctx, w, h } = r;
    const cx = w / 2,
      cy = h / 2;
    const radius = Math.min(w, h) / 2 - 12;
    const lw = 6;
    const startAngle = -Math.PI / 2;
    const endAngle = startAngle + 2 * Math.PI * (pct / 100);

    // Background ring
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth = lw;
    ctx.stroke();

    // Progress ring
    if (pct > 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, startAngle, endAngle);
      ctx.strokeStyle = level.color;
      ctx.lineWidth = lw;
      ctx.lineCap = "round";
      ctx.stroke();

      // Glow
      ctx.beginPath();
      ctx.arc(cx, cy, radius, startAngle, endAngle);
      ctx.strokeStyle = level.color;
      ctx.lineWidth = lw + 6;
      ctx.globalAlpha = 0.12;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Tick marks
    const totalLevels = LEVELS.length;
    for (let i = 0; i < totalLevels; i++) {
      const angle = startAngle + (2 * Math.PI * i) / totalLevels;
      const x1 = cx + Math.cos(angle) * (radius + 6);
      const y1 = cy + Math.sin(angle) * (radius + 6);
      const x2 = cx + Math.cos(angle) * (radius + 10);
      const y2 = cy + Math.sin(angle) * (radius + 10);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = i < level.level ? level.color : "#222";
      ctx.lineWidth = 2;
      ctx.globalAlpha = i < level.level ? 0.6 : 0.3;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }, [xp, pct, level]);

  return (
    <div className="trn-level-hero">
      <div className="trn-level-ring-wrap">
        <canvas ref={canvasRef} className="trn-level-canvas" />
        <div className="trn-level-ring-inner">
          <span className="trn-level-number">{level.level}</span>
          <span className="trn-level-label">LEVEL</span>
        </div>
      </div>
      <div className="trn-level-info">
        <div
          className="trn-level-badge"
          style={{ borderColor: level.color + "44", color: level.color }}
        >
          {level.name}
        </div>
        <p className="trn-level-tag">{level.tag}</p>
        <div className="trn-xp-bar-wrap">
          <div className="trn-xp-bar-track">
            <div
              className="trn-xp-bar-fill"
              style={{
                width: `${Math.min(pct, 100)}%`,
                background: level.color,
              }}
            />
          </div>
          <div className="trn-xp-bar-labels">
            <span>{xp} XP</span>
            <span>{next ? `${next.min} XP to ${next.name}` : "MAX LEVEL"}</span>
          </div>
          <a
            href="/app/training/levels"
            className="trn-levels-link"
            style={{ color: level.color }}
          >
            View all {LEVELS.length} levels →
          </a>
        </div>
        {next && requirements.length > 0 && (
          <div className="trn-level-reqs">
            <p className="trn-level-reqs-title">
              Level up to{" "}
              <strong style={{ color: next.color }}>{next.name}</strong> —{" "}
              {metCount}/{requirements.length} met
            </p>
            <div className="trn-level-reqs-grid">
              {requirements.map((req) => (
                <div
                  key={req.label}
                  className={`trn-req ${req.met ? "trn-req--met" : ""}`}
                >
                  <div className="trn-req-header">
                    <span className="trn-req-label">{req.label}</span>
                    {req.met ? (
                      <span className="trn-req-check">✓</span>
                    ) : (
                      <span className="trn-req-target">
                        {req.target}
                        {req.unit}
                      </span>
                    )}
                  </div>
                  <div className="trn-req-bar">
                    <div
                      className="trn-req-bar-fill"
                      style={{
                        width: `${Math.min((req.current / req.target) * 100, 100)}%`,
                        background: req.met ? "#4ade80" : level.color,
                      }}
                    />
                  </div>
                  <span className="trn-req-current">
                    {req.current}
                    {req.unit}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// PMC HERO CARDS
// ════════════════════════════════════════════════════════════════

function PmcHeroCards({ data }: { data: InsightsData }) {
  const tsb = data.formScore;
  const tsbColor = tsb > 10 ? "#6ee6ff" : tsb < -15 ? "#ff6b6b" : "#f3f3f3";
  const tsbStr = `${tsb > 0 ? "+" : ""}${Math.round(tsb)}`;

  const STATUS_MAP: Record<string, { color: string; label: string }> = {
    fresh: { color: "#6ee6ff", label: "Fresh" },
    recovered: { color: "#4ade80", label: "Recovered" },
    trained: { color: "#f0a050", label: "Absorbing" },
    tired: { color: "#ff9b6b", label: "Tired" },
    fatigued: { color: "#ff6b6b", label: "Fatigued" },
  };
  const status = STATUS_MAP[data.recoveryStatus] || STATUS_MAP.trained;

  const TREND_MAP: Record<string, { icon: string; color: string }> = {
    building: { icon: "↗", color: "#4ade80" },
    maintaining: { icon: "→", color: "#f0a050" },
    declining: { icon: "↘", color: "#ff6b6b" },
  };
  const trend =
    data.fitnessTrend !== "unknown" ? TREND_MAP[data.fitnessTrend] : null;

  return (
    <div className="trn-pmc-row">
      <div className="trn-pmc-card">
        <p className="trn-pmc-label">
          <Tip term="CTL">Fitness (CTL)</Tip>
        </p>
        <p className="trn-pmc-big" style={{ color: "#6ee6ff" }}>
          {data.fitnessScore > 0 ? Math.round(data.fitnessScore) : "—"}
        </p>
        {trend && (
          <span className="trn-pmc-trend" style={{ color: trend.color }}>
            {trend.icon} {data.fitnessTrend}
          </span>
        )}
      </div>
      <div className="trn-pmc-card">
        <p className="trn-pmc-label">
          <Tip term="ATL">Fatigue (ATL)</Tip>
        </p>
        <p className="trn-pmc-big" style={{ color: "#ff6b6b" }}>
          {data.fatigueScore > 0 ? Math.round(data.fatigueScore) : "—"}
        </p>
      </div>
      <div className="trn-pmc-card">
        <p className="trn-pmc-label">
          <Tip term="TSB">Form (TSB)</Tip>
        </p>
        <p className="trn-pmc-big" style={{ color: tsbColor }}>
          {tsbStr}
        </p>
        <span
          className="trn-pmc-status-dot"
          style={{ background: status.color }}
        />
        <span className="trn-pmc-status-text" style={{ color: status.color }}>
          {status.label}
        </span>
      </div>
      <div className="trn-pmc-card">
        <p className="trn-pmc-label">
          <Tip term="FTP">Est. FTP</Tip>
        </p>
        <p className="trn-pmc-big" style={{ color: "#f3f3f3" }}>
          {data.estimatedFtp ? `${data.estimatedFtp}` : "—"}
        </p>
        {data.estimatedFtp && <span className="trn-pmc-unit">watts</span>}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// FITNESS TIMELINE (PMC CHART)
// ════════════════════════════════════════════════════════════════

function FitnessTimeline({ loadTrend }: { loadTrend: TrainingLoad[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || loadTrend.length < 2) return;
    const r = setupCanvas(canvas);
    if (!r) return;
    const { ctx, w, h } = r;
    const pad = { top: 16, right: 16, bottom: 28, left: 42 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;

    const allVals = loadTrend.flatMap((d) => [d.ctl, d.atl, d.tsb]);
    const yMin = Math.min(0, Math.min(...allVals)) - 5;
    const yMax = Math.max(...allVals) + 10;

    const xPos = (i: number) => pad.left + (i / (loadTrend.length - 1)) * cw;
    const yPos = (v: number) =>
      pad.top + ch - ((v - yMin) / (yMax - yMin)) * ch;

    // Grid
    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 5; i++) {
      const v = yMin + ((yMax - yMin) / 5) * i;
      const y = yPos(v);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
      ctx.fillStyle = "#444";
      ctx.font = "9px Manrope, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(Math.round(v).toString(), pad.left - 6, y + 3);
    }

    // Zero line
    if (yMin < 0) {
      ctx.strokeStyle = "#333";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(pad.left, yPos(0));
      ctx.lineTo(w - pad.right, yPos(0));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // X-axis labels
    ctx.fillStyle = "#444";
    ctx.font = "8px Manrope, sans-serif";
    ctx.textAlign = "center";
    const step = Math.max(1, Math.floor(loadTrend.length / 7));
    for (let i = 0; i < loadTrend.length; i += step) {
      const d = new Date(loadTrend[i].date);
      ctx.fillText(
        d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        xPos(i),
        h - 6,
      );
    }

    // TSB fill area
    ctx.beginPath();
    ctx.moveTo(xPos(0), yPos(0));
    for (let i = 0; i < loadTrend.length; i++)
      ctx.lineTo(xPos(i), yPos(loadTrend[i].tsb));
    ctx.lineTo(xPos(loadTrend.length - 1), yPos(0));
    ctx.closePath();
    const tsbGrad = ctx.createLinearGradient(0, pad.top, 0, pad.top + ch);
    tsbGrad.addColorStop(0, "rgba(110,230,255,0.08)");
    tsbGrad.addColorStop(0.5, "rgba(110,230,255,0.02)");
    tsbGrad.addColorStop(1, "rgba(255,107,107,0.06)");
    ctx.fillStyle = tsbGrad;
    ctx.fill();

    // CTL fill under line
    ctx.beginPath();
    ctx.moveTo(xPos(0), yPos(0));
    for (let i = 0; i < loadTrend.length; i++)
      ctx.lineTo(xPos(i), yPos(loadTrend[i].ctl));
    ctx.lineTo(xPos(loadTrend.length - 1), yPos(0));
    ctx.closePath();
    const ctlGrad = ctx.createLinearGradient(0, pad.top, 0, pad.top + ch);
    ctlGrad.addColorStop(0, "rgba(110,230,255,0.12)");
    ctlGrad.addColorStop(1, "rgba(110,230,255,0.01)");
    ctx.fillStyle = ctlGrad;
    ctx.fill();

    // Draw lines
    const drawLine = (
      key: "ctl" | "atl" | "tsb",
      color: string,
      width: number,
    ) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let i = 0; i < loadTrend.length; i++) {
        const x = xPos(i),
          y = yPos(loadTrend[i][key]);
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    drawLine("tsb", "#555", 1);
    drawLine("atl", "#ff6b6b", 1.5);
    drawLine("ctl", "#6ee6ff", 2.5);

    // End dots
    const last = loadTrend[loadTrend.length - 1];
    const lx = xPos(loadTrend.length - 1);
    [
      { v: last.ctl, c: "#6ee6ff" },
      { v: last.atl, c: "#ff6b6b" },
    ].forEach(({ v, c }) => {
      ctx.beginPath();
      ctx.arc(lx, yPos(v), 4, 0, 2 * Math.PI);
      ctx.fillStyle = c;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(lx, yPos(v), 7, 0, 2 * Math.PI);
      ctx.fillStyle = c;
      ctx.globalAlpha = 0.2;
      ctx.fill();
      ctx.globalAlpha = 1;
    });
  }, [loadTrend]);

  return (
    <div className="trn-section">
      <SectionTitle icon="timeline" color="#6ee6ff">
        Performance Management
      </SectionTitle>
      <div className="trn-chart-container">
        <canvas ref={canvasRef} style={{ width: "100%", height: 260 }} />
      </div>
      <div className="trn-chart-legend">
        <LegendDot color="#6ee6ff" label="Fitness (CTL)" />
        <LegendDot color="#ff6b6b" label="Fatigue (ATL)" />
        <LegendDot color="#555" label="Form (TSB)" />
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// DAILY TSS CHART
// ════════════════════════════════════════════════════════════════

function DailyTssChart({ loadTrend }: { loadTrend: TrainingLoad[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const last42 = loadTrend.slice(-42);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || last42.length === 0) return;
    const r = setupCanvas(canvas);
    if (!r) return;
    const { ctx, w, h } = r;
    const pad = { top: 12, right: 12, bottom: 28, left: 36 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;
    const maxTss = Math.max(...last42.map((d) => d.tss), 1);
    const barW = Math.max(2, cw / last42.length - 2);

    for (let i = 0; i < last42.length; i++) {
      const x = pad.left + (i / last42.length) * cw + 1;
      const barH = (last42[i].tss / maxTss) * ch;
      const y = pad.top + ch - barH;

      if (last42[i].tss > 0) {
        const grad = ctx.createLinearGradient(x, y, x, y + barH);
        grad.addColorStop(0, "#6ee6ff");
        grad.addColorStop(1, "#6ee6ff33");
        ctx.fillStyle = grad;
        ctx.globalAlpha = 0.8;
      } else {
        ctx.fillStyle = "#1e1e1e";
        ctx.globalAlpha = 0.3;
      }
      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, 1);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // X-axis labels
    ctx.fillStyle = "#444";
    ctx.font = "8px Manrope, sans-serif";
    ctx.textAlign = "center";
    for (let i = 0; i < last42.length; i += 7) {
      const x = pad.left + (i / last42.length) * cw + barW / 2;
      const d = new Date(last42[i].date);
      ctx.fillText(
        d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        x,
        h - 6,
      );
    }

    // Y-axis
    ctx.fillStyle = "#444";
    ctx.font = "9px Manrope, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("0", pad.left - 6, pad.top + ch + 3);
    ctx.fillText(Math.round(maxTss).toString(), pad.left - 6, pad.top + 10);
    ctx.fillText(
      Math.round(maxTss / 2).toString(),
      pad.left - 6,
      pad.top + ch / 2 + 3,
    );
  }, [last42]);

  return (
    <div className="trn-section">
      <SectionTitle icon="bar" color="#6ee6ff">
        Daily Training Stress
      </SectionTitle>
      <div className="trn-chart-container">
        <canvas ref={canvasRef} style={{ width: "100%", height: 200 }} />
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// WEEKLY PROGRESSION
// ════════════════════════════════════════════════════════════════

function WeeklyProgression({ weeks }: { weeks: WeekSummary[] }) {
  if (weeks.length === 0) return null;
  const display = weeks.slice(0, 12).reverse();
  const maxTss = Math.max(...display.map((w) => w.tss), 1);
  const maxDist = Math.max(...display.map((w) => w.distanceMiles), 1);

  return (
    <div className="trn-section">
      <SectionTitle icon="trend" color="#4ade80">
        Weekly Progression
      </SectionTitle>
      <div className="trn-week-grid">
        {display.map((wk, i) => {
          const tssPct = Math.max(4, (wk.tss / maxTss) * 100);
          const distPct = Math.max(4, (wk.distanceMiles / maxDist) * 100);
          const isCurrent = i === display.length - 1;
          const label = new Date(wk.weekStart).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          });
          return (
            <div key={wk.weekStart} className="trn-week-col">
              <div className="trn-week-bars">
                <div
                  className="trn-week-bar"
                  style={{
                    height: `${tssPct}%`,
                    background: isCurrent ? "#6ee6ff" : "#2a2a2a",
                  }}
                />
                <div
                  className="trn-week-bar"
                  style={{
                    height: `${distPct}%`,
                    background: isCurrent ? "#4ade80" : "#1e1e1e",
                  }}
                />
              </div>
              <div className="trn-week-meta">
                <span className="trn-week-label">
                  {isCurrent ? "Now" : label}
                </span>
                <span className="trn-week-rides">{wk.rides}r</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="trn-chart-legend" style={{ marginTop: 8 }}>
        <LegendDot color="#6ee6ff" label="TSS" />
        <LegendDot color="#4ade80" label="Distance" />
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// ZONE DISTRIBUTION
// ════════════════════════════════════════════════════════════════

const ZONES = [
  { key: "recovery" as const, label: "Recovery", color: "#3a5a3a" },
  { key: "endurance" as const, label: "Endurance", color: "#4ade80" },
  { key: "tempo" as const, label: "Tempo", color: "#f0a050" },
  { key: "threshold" as const, label: "Threshold", color: "#ff6b6b" },
  { key: "vo2max" as const, label: "VO2max", color: "#c060ff" },
];

function ZoneDistributionPanel({ zd }: { zd: ZoneDistribution }) {
  return (
    <div className="trn-section">
      <SectionTitle icon="zone" color="#f0a050">
        Intensity Distribution
      </SectionTitle>
      <div className="trn-zone-list">
        {ZONES.map((z) => {
          const pct = zd[z.key];
          return (
            <div key={z.key} className="trn-zone-row">
              <span className="trn-zone-label">{z.label}</span>
              <div className="trn-zone-bar-track">
                <div
                  className="trn-zone-bar-fill"
                  style={{ width: `${Math.max(pct, 1)}%`, background: z.color }}
                />
              </div>
              <span className="trn-zone-pct" style={{ color: z.color }}>
                {pct}%
              </span>
            </div>
          );
        })}
      </div>
      <p className="trn-zone-footnote">
        Based on {zd.totalClassified} classified rides (90 days)
      </p>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// KEY METRICS PANEL
// ════════════════════════════════════════════════════════════════

function KeyMetricsPanel({ data }: { data: InsightsData }) {
  const metrics = [
    {
      label: "Training Age",
      value: `${data.trainingAgeDays}`,
      unit: "days",
      color: "#6ee6ff",
    },
    {
      label: "Total Rides",
      value: fmtNum(data.totalRides),
      unit: "",
      color: "#f3f3f3",
    },
    {
      label: "Total Distance",
      value: fmtNum(Math.round(data.totalDistanceMiles)),
      unit: "mi",
      color: "#4ade80",
    },
    {
      label: "Total Elevation",
      value: fmtNum(Math.round(data.totalElevationFt)),
      unit: "ft",
      color: "#4ade80",
    },
    {
      label: "Total Hours",
      value: Math.round(data.totalHours).toString(),
      unit: "h",
      color: "#f0a050",
    },
    {
      label: "Avg Ride",
      value: data.avgRideDurationMin > 0 ? `${data.avgRideDurationMin}` : "—",
      unit: "min",
      color: "#f3f3f3",
    },
    {
      label: "Consistency",
      value: `${data.consistencyScore}`,
      unit: "%",
      color:
        data.consistencyScore > 70
          ? "#4ade80"
          : data.consistencyScore > 40
            ? "#f0a050"
            : "#ff6b6b",
    },
    {
      label: "Best Power (28d)",
      value: data.bestRecentPower ? `${data.bestRecentPower}` : "—",
      unit: "w",
      color: "#6ee6ff",
    },
    {
      label: "Longest Ride (28d)",
      value:
        data.longestRecentRideMiles > 0
          ? `${data.longestRecentRideMiles}`
          : "—",
      unit: "mi",
      color: "#f3f3f3",
    },
    {
      label: "Load Ramp",
      value:
        data.weeklyLoadRampPct != null
          ? `${data.weeklyLoadRampPct > 0 ? "+" : ""}${data.weeklyLoadRampPct}`
          : "—",
      unit: "%",
      color: (data.weeklyLoadRampPct ?? 0) > 10 ? "#ff6b6b" : "#4ade80",
    },
    {
      label: "HR Efficiency",
      value: data.avgHrEfficiency ? `${data.avgHrEfficiency}` : "—",
      unit: "w/bpm",
      color: "#f3f3f3",
    },
    {
      label: "Peak HR Eff.",
      value: data.peakHrEfficiency ? `${data.peakHrEfficiency}` : "—",
      unit: "w/bpm",
      color: "#6ee6ff",
    },
  ];

  return (
    <div className="trn-section">
      <SectionTitle icon="metrics" color="#6ee6ff">
        Key Metrics
      </SectionTitle>
      <div className="trn-metrics-grid">
        {metrics.map((m) => (
          <div key={m.label} className="trn-metric-cell">
            <p className="trn-metric-label">{m.label}</p>
            <p className="trn-metric-value" style={{ color: m.color }}>
              {m.value}
              {m.unit && <span className="trn-metric-unit">{m.unit}</span>}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// THIS WEEK STRIP
// ════════════════════════════════════════════════════════════════

function ThisWeekStrip({ stats }: { stats: StatsData }) {
  const w = stats.thisWeek;
  return (
    <div className="trn-section">
      <SectionTitle icon="week" color="#c060ff">
        This Week
      </SectionTitle>
      <div className="trn-strip">
        <StripCell label="Rides" value={w.rides.toString()} />
        <StripCell label="Distance" value={`${fmtDist(w.distance)} mi`} />
        <StripCell label="Time" value={fmtHours(w.time)} />
        <StripCell label="Elevation" value={`${fmtElev(w.elevation)} ft`} />
        <StripCell
          label="Avg Power"
          value={w.avgPower ? `${Math.round(w.avgPower)} w` : "—"}
        />
        <StripCell
          label="Avg HR"
          value={w.avgHr ? `${Math.round(w.avgHr)} bpm` : "—"}
        />
      </div>
    </div>
  );
}

function StripCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="trn-strip-cell">
      <p className="trn-strip-label">{label}</p>
      <p className="trn-strip-value">{value}</p>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// ALL-TIME RECORDS
// ════════════════════════════════════════════════════════════════

function AllTimeRecords({ stats }: { stats: StatsData }) {
  const a = stats.allTime;
  const records = [
    {
      label: "Total Distance",
      value: fmtDist(a.distance),
      unit: "mi",
      icon: "🛣️",
    },
    { label: "Total Time", value: fmtHours(a.time), unit: "", icon: "⏱️" },
    {
      label: "Total Elevation",
      value: fmtElev(a.elevation),
      unit: "ft",
      icon: "⛰️",
    },
    {
      label: "Total Energy",
      value: a.energy > 0 ? fmtNum(Math.round(a.energy)) : "—",
      unit: "kJ",
      icon: "⚡",
    },
    {
      label: "Longest Ride",
      value: a.longestRide ? fmtDist(a.longestRide) : "—",
      unit: "mi",
      icon: "🏆",
    },
    {
      label: "Best Avg Power",
      value: a.bestPower ? `${Math.round(a.bestPower)}` : "—",
      unit: "w",
      icon: "💪",
    },
  ];

  return (
    <div className="trn-section">
      <SectionTitle icon="trophy" color="#f0a050">
        All-Time Records
      </SectionTitle>
      <div className="trn-records-grid">
        {records.map((r) => (
          <div key={r.label} className="trn-record-card">
            <span className="trn-record-icon">{r.icon}</span>
            <p className="trn-record-label">{r.label}</p>
            <p className="trn-record-value">
              {r.value}
              {r.unit && <span className="trn-record-unit">{r.unit}</span>}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// INSIGHTS & RECOMMENDATIONS
// ════════════════════════════════════════════════════════════════

function InsightsSection({
  insights,
  recommendations,
}: {
  insights: Insight[];
  recommendations: Recommendation[];
}) {
  return (
    <div className="trn-two-col">
      {recommendations.length > 0 && (
        <div className="trn-section">
          <SectionTitle icon="target" color="#6ee6ff">
            Your Next Move
          </SectionTitle>
          <div className="trn-insight-list">
            {recommendations.map((r, i) => {
              const icons: Record<string, string> = {
                ride: "🚴",
                rest: "💤",
                focus: "🎯",
                warning: "⚠️",
              };
              return (
                <div key={i} className="trn-rec-card">
                  <span className="trn-rec-icon">{icons[r.type] || "🎯"}</span>
                  <div>
                    <p className="trn-rec-title">{r.title}</p>
                    <p className="trn-rec-body">{r.body}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {insights.length > 0 && (
        <div className="trn-section">
          <SectionTitle icon="insights" color="#c060ff">
            Training Insights
          </SectionTitle>
          <div className="trn-insight-list">
            {insights.map((ins, i) => (
              <div key={i} className="trn-insight-card">
                <div>
                  <p className="trn-insight-title">{ins.title}</p>
                  <p className="trn-insight-body">{ins.body}</p>
                </div>
                <div className="trn-insight-footer">
                  <span className="trn-insight-cat">{ins.category}</span>
                  {ins.metric && (
                    <span className="trn-insight-metric">{ins.metric}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// SHARED COMPONENTS
// ════════════════════════════════════════════════════════════════

function SectionTitle({
  children,
  icon,
  color,
}: {
  children: React.ReactNode;
  icon: string;
  color: string;
}) {
  const icons: Record<string, React.ReactNode> = {
    timeline: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
      </svg>
    ),
    bar: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M4 14h4v7H4zM10 9h4v12h-4zM16 4h4v17h-4z" />
      </svg>
    ),
    trend: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
        <polyline points="16 7 22 7 22 13" />
      </svg>
    ),
    zone: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path strokeLinecap="round" d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
      </svg>
    ),
    metrics: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M3 9h18M9 21V9" />
      </svg>
    ),
    week: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <path d="M16 2v4M8 2v4M3 10h18" />
      </svg>
    ),
    trophy: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M6 9H4a2 2 0 01-2-2V5a2 2 0 012-2h2M18 9h2a2 2 0 002-2V5a2 2 0 00-2-2h-2M8 21h8M12 17v4M6 3h12v6a6 6 0 11-12 0V3z" />
      </svg>
    ),
    target: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <circle cx="12" cy="12" r="10" />
        <circle cx="12" cy="12" r="6" />
        <circle cx="12" cy="12" r="2" />
      </svg>
    ),
    insights: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M12 16v-4M12 8h.01" />
      </svg>
    ),
  };

  return (
    <h2 className="trn-sec-title">
      <span className="trn-sec-icon" style={{ color }}>
        {icons[icon]}
      </span>
      {children}
    </h2>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="trn-legend-item">
      <span className="trn-legend-dot" style={{ background: color }} />
      {label}
    </span>
  );
}

// ════════════════════════════════════════════════════════════════
// NUTRITION & FUEL
// ════════════════════════════════════════════════════════════════

function NutritionFuelSection({ ns }: { ns: NutritionSnapshot }) {
  // Safe defaults — API may return null/undefined for any field
  const eaten = ns.caloriesEaten ?? 0;
  const target = ns.dailyCalorieTarget ?? 0;
  const burned = ns.caloriesBurned ?? 0;
  const remaining = ns.remaining ?? target - eaten + burned;
  const meals = ns.mealsLogged ?? 0;
  const weekAvg = ns.weekAvgCalories ?? 0;
  const weekDays = ns.weekDaysLogged ?? 0;
  const weekAdh = ns.weekAdherence;
  const protG = ns.proteinGrams ?? 0;
  const carbG = ns.carbGrams ?? 0;
  const fatG = ns.fatGrams ?? 0;
  const protMax = ns.proteinTarget ?? 0;
  const carbMax = ns.carbTarget ?? 0;
  const fatMax = ns.fatTarget ?? 0;

  // If there's no goal set and nothing logged, show a setup prompt instead
  const hasGoal = target > 0;
  const hasData = eaten > 0 || meals > 0 || weekDays > 0;

  if (!hasGoal && !hasData) {
    return (
      <div className="trn-section">
        <SectionTitle icon="target" color="#4ade80">
          Nutrition &amp; Fuel
        </SectionTitle>
        <div className="rounded border border-[#1e1e1e] bg-[#111] p-5 text-center">
          <p className="text-sm text-steel">
            No nutrition goal set yet. Track your food to see calorie &amp;
            macro data here.
          </p>
          <a
            href="/app/nutrition"
            className="mt-3 inline-block rounded-[3px] bg-emerald-500/10 border border-emerald-500/20 px-4 py-2 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/20 transition"
          >
            Set up nutrition →
          </a>
        </div>
      </div>
    );
  }

  const pct = target > 0 ? Math.min(eaten / target, 1) : 0;
  const isOver = remaining < 0;
  const ringColor = pct > 0.95 ? "#ff6b6b" : pct > 0.8 ? "#f0a050" : "#4ade80";

  const RING_R = 52;
  const RING_STROKE = 7;
  const RING_CIRC = 2 * Math.PI * RING_R;
  const SVG_SIZE = (RING_R + RING_STROKE) * 2;

  const macros = [
    { label: "Protein", val: protG, max: protMax, color: "#60a5fa" },
    { label: "Carbs", val: carbG, max: carbMax, color: "#f0a050" },
    { label: "Fat", val: fatG, max: fatMax, color: "#f87171" },
  ];

  return (
    <div className="trn-section">
      <SectionTitle icon="target" color="#4ade80">
        Nutrition &amp; Fuel
      </SectionTitle>
      <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
        {/* Left: Ring + balance */}
        <div className="flex items-center gap-6">
          {/* SVG Ring */}
          <div
            className="relative shrink-0"
            style={{ width: SVG_SIZE, height: SVG_SIZE }}
          >
            <svg width={SVG_SIZE} height={SVG_SIZE}>
              <circle
                cx={SVG_SIZE / 2}
                cy={SVG_SIZE / 2}
                r={RING_R}
                stroke="#1a1a1a"
                strokeWidth={RING_STROKE}
                fill="none"
              />
              <circle
                cx={SVG_SIZE / 2}
                cy={SVG_SIZE / 2}
                r={RING_R}
                stroke={ringColor}
                strokeWidth={RING_STROKE}
                fill="none"
                strokeDasharray={`${RING_CIRC}`}
                strokeDashoffset={RING_CIRC * (1 - pct)}
                strokeLinecap="round"
                transform={`rotate(-90 ${SVG_SIZE / 2} ${SVG_SIZE / 2})`}
                style={{ transition: "stroke-dashoffset 0.8s ease" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-xl font-bold text-chalk">
                {eaten > 0 ? eaten.toLocaleString() : "0"}
              </span>
              <span className="text-[0.6rem] text-steel">kcal eaten</span>
            </div>
          </div>

          {/* Balance stats */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-[0.6rem] font-semibold uppercase tracking-wider text-steel w-14">
                Target
              </span>
              <span className="font-display text-sm font-bold text-chalk">
                {target > 0 ? target.toLocaleString() : "—"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[0.6rem] font-semibold uppercase tracking-wider text-steel w-14">
                Burned
              </span>
              <span className="font-display text-sm font-bold text-cyan-400">
                {burned > 0 ? burned.toLocaleString() : "0"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[0.6rem] font-semibold uppercase tracking-wider text-steel w-14">
                {isOver ? "Over" : "Left"}
              </span>
              <span
                className={`font-display text-sm font-bold ${isOver ? "text-red-400" : "text-emerald-400"}`}
              >
                {target > 0 ? Math.abs(remaining).toLocaleString() : "—"}
              </span>
            </div>
            {ns.goalLabel && (
              <span className="inline-block rounded border border-[#2a2a2a] bg-[#111] px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-wider text-steel">
                {ns.goalLabel}
              </span>
            )}
          </div>
        </div>

        {/* Right: Macros + weekly */}
        <div className="space-y-3">
          {/* Macro bars */}
          {protMax > 0 && (
            <div className="space-y-2">
              {macros.map((m) => {
                const mPct =
                  m.max > 0
                    ? Math.min(Math.round((m.val / m.max) * 100), 100)
                    : 0;
                return (
                  <div key={m.label}>
                    <div className="mb-1 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="inline-block h-1.5 w-1.5 rounded-full"
                          style={{ background: m.color }}
                        />
                        <span className="text-[0.65rem] font-semibold uppercase tracking-wider text-steel">
                          {m.label}
                        </span>
                      </div>
                      <span className="text-[0.65rem] text-steel">
                        {Math.round(m.val)}g / {m.max}g
                      </span>
                    </div>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-[#1a1a1a]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${mPct}%`, background: m.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Weekly stats row */}
          <div className="flex flex-wrap gap-4 pt-1">
            {weekAvg > 0 && (
              <div>
                <span className="font-display text-sm font-bold text-chalk">
                  {weekAvg.toLocaleString()}
                </span>
                <span className="ml-1 text-[0.6rem] text-steel">avg kcal</span>
              </div>
            )}
            <div>
              <span className="font-display text-sm font-bold text-chalk">
                {weekDays}/7
              </span>
              <span className="ml-1 text-[0.6rem] text-steel">days logged</span>
            </div>
            <div>
              <span className="font-display text-sm font-bold text-chalk">
                {meals}
              </span>
              <span className="ml-1 text-[0.6rem] text-steel">meals today</span>
            </div>
            {weekAdh != null && weekAdh > 0 && (
              <div>
                <span
                  className={`font-display text-sm font-bold ${weekAdh >= 80 ? "text-emerald-400" : weekAdh >= 50 ? "text-amber-400" : "text-red-400"}`}
                >
                  {weekAdh}%
                </span>
                <span className="ml-1 text-[0.6rem] text-steel">adherence</span>
              </div>
            )}
          </div>

          {/* Link to nutrition page */}
          <a
            href="/app/nutrition"
            className="inline-block text-[0.7rem] font-semibold text-emerald-400 hover:text-emerald-300 transition"
          >
            View full nutrition →
          </a>
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// MAIN TRAINING PAGE
// ════════════════════════════════════════════════════════════════

export default function TrainingPage() {
  const [data, setData] = useState<InsightsData | null>(null);
  const [stats, setStats] = useState<StatsData | null>(null);
  const [forecast, setForecast] = useState<ForecastReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    function tryLoad() {
      if (!(window as any).__cadivUser) return false;
      Promise.all([
        fetch("/api/insights", { credentials: "include" }).then((r) =>
          r.ok ? r.json() : null,
        ),
        fetch("/api/activities/stats", { credentials: "include" }).then((r) =>
          r.ok ? r.json() : null,
        ),
      ])
        .then(([insData, statsData]) => {
          setData(insData);
          setStats(statsData);
          // Fetch weather forecast (non-blocking)
          fetch("/api/weather/forecast", { credentials: "include" })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
              if (d?.forecast) setForecast(d.forecast);
            })
            .catch(() => {});
        })
        .catch(console.error)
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

  if (loading) {
    return (
      <div className="trn-loading">
        <div className="trn-spinner" />
      </div>
    );
  }

  if (!data || data.totalRides === 0) {
    return (
      <div className="trn-empty">
        <p>Import your rides to unlock training intelligence</p>
        <a href="/app/dash" className="trn-empty-link">
          Go to Dashboard
        </a>
      </div>
    );
  }

  return (
    <div className="trn-page cadiv-fade-up">
      {/* Header */}
      <div className="trn-header">
        <div>
          <h1 className="trn-page-title">Training</h1>
          <p className="trn-page-sub">
            Performance analytics &amp; coaching intelligence
          </p>
        </div>
        <a href="/app/dash" className="trn-back-link">
          ← Dashboard
        </a>
      </div>

      {/* Rider Level */}
      <RiderLevelHero data={data} />

      {/* PMC Hero */}
      <PmcHeroCards data={data} />

      {/* Fitness Timeline */}
      {data.loadTrend.length > 7 && (
        <FitnessTimeline loadTrend={data.loadTrend} />
      )}

      {/* Two-column: Daily TSS + Weekly Progression */}
      <div className="trn-two-col">
        {data.loadTrend.length > 7 && (
          <DailyTssChart loadTrend={data.loadTrend} />
        )}
        {data.weeklyProgression && (
          <WeeklyProgression weeks={data.weeklyProgression} />
        )}
      </div>

      {/* Zone Distribution + This Week */}
      <div className="trn-two-col">
        {data.zoneDistribution && data.zoneDistribution.totalClassified > 0 && (
          <ZoneDistributionPanel zd={data.zoneDistribution} />
        )}
        {stats && <ThisWeekStrip stats={stats} />}
      </div>

      {/* Nutrition & Fuel */}
      {data.nutritionSnapshot && (
        <NutritionFuelSection ns={data.nutritionSnapshot} />
      )}

      {/* Key Metrics */}
      <KeyMetricsPanel data={data} />

      {/* All-Time Records */}
      {stats && <AllTimeRecords stats={stats} />}

      {/* Weather Forecast */}
      {forecast && (
        <div className="trn-section">
          <h2 className="trn-section-title">
            <span
              className="w-4 h-4 inline-block align-middle mr-1.5"
              style={{ color: "#f59e0b" }}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="12" cy="12" r="5" />
                <line x1="12" y1="1" x2="12" y2="3" />
                <line x1="12" y1="21" x2="12" y2="23" />
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                <line x1="1" y1="12" x2="3" y2="12" />
                <line x1="21" y1="12" x2="23" y2="12" />
              </svg>
            </span>
            7-Day Ride Forecast
          </h2>
          <ForecastPanel days={forecast.days} advice={forecast.rideAdvice} />
        </div>
      )}

      {/* Insights & Recommendations */}
      <InsightsSection
        insights={data.insights}
        recommendations={data.recommendations}
      />
    </div>
  );
}
