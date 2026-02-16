import { useEffect, useState } from "react";
import {
  fmtDistance,
  fmtDistanceUnit,
  fmtElevation,
  fmtElevationUnit,
  fmtStatDuration,
} from "../../lib/format";
import type {
  Insight,
  InsightsResponse,
  Recommendation,
  StatsResponse,
} from "../../lib/types";
import { Tip } from "../shared/Tooltip";

// ---- Reusable stat cell ----
function StatCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-[#111] px-2 py-2">
      <p className="text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-[#999] leading-none">
        {label}
      </p>
      <p className="mt-1 font-display text-[0.85rem] font-semibold text-chalk leading-tight">
        {value}
      </p>
    </div>
  );
}

// ---- PMC metric cell ----
function PmcCell({
  label,
  value,
  color,
}: {
  label: React.ReactNode;
  value: string;
  color: string;
}) {
  return (
    <div className="bg-[#111] px-2.5 py-2.5 text-center">
      <p className="text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-[#999] leading-none">
        {label}
      </p>
      <p
        className="font-display text-base font-semibold mt-1"
        style={{ color }}
      >
        {value}
      </p>
    </div>
  );
}

// ---- Zone bar ----
const ZONE_CONFIG = [
  { key: "recovery", label: "Recovery", color: "#3a5a3a" },
  { key: "endurance", label: "Endurance", color: "#6ee6ff" },
  { key: "tempo", label: "Tempo", color: "#f0a050" },
  { key: "threshold", label: "Threshold", color: "#ff6b6b" },
  { key: "vo2max", label: "VO2max", color: "#c060ff" },
] as const;

function ZoneBar({
  label,
  pct,
  color,
}: {
  label: string;
  pct: number;
  color: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[0.65rem] font-semibold text-[#999] w-16 text-right">
        {label}
      </span>
      <div className="flex-1 h-2.5 bg-[#1a1a1a] rounded-sm overflow-hidden">
        <div
          className="h-full rounded-sm transition-all duration-500"
          style={{ width: `${Math.max(pct, 2)}%`, background: color }}
        />
      </div>
      <span className="text-[0.7rem] font-display font-semibold text-[#bbb] w-8">
        {pct}%
      </span>
    </div>
  );
}

// ---- Recommendation card ----
const REC_STYLES: Record<string, { accent: string; icon: string }> = {
  ride: { accent: "text-glow", icon: "\u{1F6B4}" },
  rest: { accent: "text-[#f0a050]", icon: "\u{1F4A4}" },
  focus: { accent: "text-[#a78bfa]", icon: "\u{1F3AF}" },
  warning: { accent: "text-[#ff6b6b]", icon: "\u{26A0}\u{FE0F}" },
};

function RecCard({ rec }: { rec: Recommendation }) {
  const s = REC_STYLES[rec.type] || REC_STYLES.focus;
  return (
    <div className="border border-[#1e1e1e] rounded bg-[#111] p-3">
      <div className="flex items-start gap-2">
        <span className="text-sm mt-px">{s.icon}</span>
        <div className="min-w-0">
          <p className="text-[0.8rem] font-bold text-chalk leading-tight">
            {rec.title}
          </p>
          <p className="text-[0.72rem] text-[#bbb] leading-relaxed mt-1">
            {rec.body}
          </p>
        </div>
      </div>
    </div>
  );
}

// ---- Insight card ----
function InsightCard({ insight }: { insight: Insight }) {
  return (
    <div className="border border-[#1e1e1e] rounded bg-[#111] px-3 py-2.5 transition-colors duration-200 hover:border-[#2a2a2a] border-l-2 border-l-[#2a2a2a]">
      <p className="text-[0.8rem] font-bold text-[#e0e0e0] leading-tight">
        {insight.title}
      </p>
      <p className="text-[0.72rem] text-[#bbb] leading-relaxed mt-0.5">
        {insight.body}
      </p>
      {insight.metric && (
        <span className="inline-block mt-1 font-display text-[0.75rem] font-semibold text-glow">
          {insight.metric}
        </span>
      )}
    </div>
  );
}

// ---- Key metric cell ----
function KeyMetric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-[#999]">
        {label}
      </p>
      <p className="font-display text-sm font-semibold text-chalk">{value}</p>
    </div>
  );
}

// ---- Section header ----
function SectionHeader({
  children,
  color = "text-[#888]",
}: {
  children: React.ReactNode;
  color?: string;
}) {
  return (
    <div className="flex items-center gap-2 mb-2">
      <h3
        className={`text-[0.7rem] font-bold uppercase tracking-[0.12em] ${color}`}
      >
        {children}
      </h3>
      <div className="flex-1 h-px bg-[#1e1e1e]" />
    </div>
  );
}

// ---- Status config ----
const STATUS_MAP: Record<
  string,
  { color: string; label: string; detail: string }
> = {
  fresh: {
    color: "#6ee6ff",
    label: "Fresh & Ready",
    detail: "You're well-rested. Great day for a hard effort.",
  },
  recovered: {
    color: "#4ade80",
    label: "Recovered",
    detail: "Good recovery. You can push today.",
  },
  trained: {
    color: "#f0a050",
    label: "Training Absorbed",
    detail: "Balanced load — steady progress.",
  },
  tired: {
    color: "#ff9b6b",
    label: "Fatigue Building",
    detail: "Consider an easy day or recovery ride.",
  },
  fatigued: {
    color: "#ff6b6b",
    label: "Heavy Fatigue",
    detail: "Rest day recommended. Recovery is where fitness happens.",
  },
};

const TREND_MAP: Record<
  string,
  { icon: string; text: string; borderColor: string; color: string }
> = {
  building: {
    icon: "\u2197",
    text: "Fitness Building",
    borderColor: "#1a3a1a",
    color: "#4ade80",
  },
  maintaining: {
    icon: "\u2192",
    text: "Maintaining",
    borderColor: "#2a2a1a",
    color: "#f0a050",
  },
  declining: {
    icon: "\u2198",
    text: "Fitness Declining",
    borderColor: "#3a1a1a",
    color: "#ff6b6b",
  },
};

// ---- Weekly volume trend ----
function WeeklyVolume({ weeks }: { weeks: StatsResponse["weeklyTrend"] }) {
  const maxDist = Math.max(...weeks.map((w) => w.distance), 1);
  return (
    <div className="border border-[#1e1e1e] rounded bg-[#111] p-3.5">
      <h3 className="font-display text-xs uppercase tracking-[0.14em] text-[#888]">
        Weekly Volume
      </h3>
      <div className="mt-3 grid grid-cols-4 gap-1.5 h-20 items-end">
        {weeks.map((week, i) => {
          const pct = Math.max(4, (week.distance / maxDist) * 100);
          const isCurrent = i === 0;
          const label = isCurrent
            ? "Now"
            : new Date(week.weekStart).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              });
          return (
            <div
              key={i}
              className="flex flex-col items-center h-full justify-end"
            >
              <div
                className={`w-full min-h-[3px] rounded-t transition-all duration-300 ${isCurrent ? "bg-glow" : "bg-[#2a2a2a]"}`}
                style={{ height: `${pct}%` }}
              />
              <p className="mt-1 text-[0.65rem] font-semibold text-[#888] text-center">
                {label}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---- Main TrainingPanel ----
export default function TrainingPanel() {
  const [insights, setInsights] = useState<InsightsResponse | null>(null);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/insights", { credentials: "include" }).then((r) =>
        r.ok ? r.json() : null,
      ),
      fetch("/api/activities/stats", { credentials: "include" }).then((r) =>
        r.ok ? r.json() : null,
      ),
    ])
      .then(([insData, statsData]) => {
        setInsights(insData);
        setStats(statsData);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <aside
        className="flex flex-col gap-3 lg:sticky lg:top-6 lg:max-h-[calc(100vh-4rem)] lg:overflow-y-auto lg:pr-1"
        style={{ scrollbarWidth: "thin", scrollbarColor: "#222 transparent" }}
      >
        <Header />
        <div className="flex items-center justify-center py-12">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#2a2a2a] border-t-glow" />
        </div>
      </aside>
    );
  }

  if (!insights || insights.totalRides === 0) {
    return (
      <aside
        className="flex flex-col gap-3 lg:sticky lg:top-6 lg:max-h-[calc(100vh-4rem)] lg:overflow-y-auto lg:pr-1"
        style={{ scrollbarWidth: "thin", scrollbarColor: "#222 transparent" }}
      >
        <Header />
        <div className="border border-[#1e1e1e] rounded bg-[#111] p-6 text-center">
          <p className="text-sm text-[#999]">
            Import your rides to unlock training intelligence
          </p>
        </div>
      </aside>
    );
  }

  const status = STATUS_MAP[insights.recoveryStatus] || STATUS_MAP.trained;
  const trend =
    insights.fitnessTrend && insights.fitnessTrend !== "unknown"
      ? TREND_MAP[insights.fitnessTrend]
      : null;

  const tsb = insights.formScore;
  const tsbColor = tsb > 10 ? "#6ee6ff" : tsb < -15 ? "#ff6b6b" : "#f3f3f3";
  const tsbStr = tsb !== 0 ? `${tsb > 0 ? "+" : ""}${Math.round(tsb)}` : "0";
  const zd = insights.zoneDistribution;
  const recs = insights.recommendations?.slice(0, 4) ?? [];
  const insightCards = insights.insights?.slice(0, 8) ?? [];
  const w = stats?.thisWeek;
  const a = stats?.allTime;

  return (
    <aside
      className="flex flex-col gap-3 lg:sticky lg:top-6 lg:max-h-[calc(100vh-4rem)] lg:overflow-y-auto lg:pr-1"
      style={{ scrollbarWidth: "thin", scrollbarColor: "#222 transparent" }}
    >
      <Header />

      {/* Training Status Hero */}
      <div className="border border-[#1e1e1e] rounded bg-[#111] p-4">
        <div className="flex items-center gap-3 mb-3">
          <div
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: status.color }}
          />
          <div>
            <p className="text-xs font-bold text-chalk uppercase tracking-[0.08em]">
              {status.label}
            </p>
            <p className="text-[0.75rem] text-[#aaa] mt-0.5">{status.detail}</p>
          </div>
        </div>
        {trend && (
          <span
            className="inline-flex items-center gap-1 text-[0.7rem] font-semibold uppercase tracking-[0.08em] px-2 py-0.5 rounded-sm border"
            style={{ borderColor: trend.borderColor, color: trend.color }}
          >
            <span>{trend.icon}</span>
            <span>{trend.text}</span>
          </span>
        )}
      </div>

      {/* PMC Metrics */}
      <div className="border border-[#1e1e1e] rounded bg-[#111]">
        <div className="grid grid-cols-4 gap-px bg-[#1a1a1a] rounded overflow-hidden">
          <PmcCell
            label={<Tip term="CTL">Fitness</Tip>}
            value={
              insights.fitnessScore > 0
                ? String(Math.round(insights.fitnessScore))
                : "—"
            }
            color="#6ee6ff"
          />
          <PmcCell
            label={<Tip term="ATL">Fatigue</Tip>}
            value={
              insights.fatigueScore > 0
                ? String(Math.round(insights.fatigueScore))
                : "—"
            }
            color="#ff6b6b"
          />
          <PmcCell
            label={<Tip term="TSB">Form</Tip>}
            value={tsbStr}
            color={tsbColor}
          />
          <PmcCell
            label={<Tip term="FTP">Est. FTP</Tip>}
            value={insights.estimatedFtp ? `${insights.estimatedFtp}w` : "—"}
            color="#f3f3f3"
          />
        </div>
      </div>

      {/* Nutrition & Fuel */}
      {(insights as any).nutritionSnapshot &&
        (() => {
          const ns = (insights as any).nutritionSnapshot;
          const calPct =
            ns.goal.dailyCalorieTarget > 0
              ? Math.min(
                  Math.round(
                    (ns.today.calories / ns.goal.dailyCalorieTarget) * 100,
                  ),
                  150,
                )
              : 0;
          const remaining =
            ns.goal.dailyCalorieTarget -
            ns.today.calories +
            ns.today.caloriesBurned;
          const isOver = remaining < 0;
          const GOAL_LABELS: Record<string, string> = {
            weight_loss: "Weight Loss",
            maintenance: "Maintenance",
            muscle_gain: "Muscle Gain",
            performance: "Performance",
          };
          return (
            <div className="border border-[#1e1e1e] rounded bg-[#111] p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-[#4ade80]">
                  Nutrition & Fuel
                </h3>
                <a
                  href="/app/nutrition"
                  className="text-[0.65rem] font-semibold uppercase tracking-[0.08em] text-[#999] hover:text-chalk transition"
                >
                  Details →
                </a>
              </div>
              {/* Balance row */}
              <div className="grid grid-cols-3 gap-px bg-[#1a1a1a] rounded overflow-hidden mb-3">
                <div className="bg-[#111] px-2 py-2 text-center">
                  <p className="font-display text-base font-semibold text-chalk">
                    {ns.today.calories.toLocaleString()}
                  </p>
                  <p className="text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-[#999]">
                    Eaten
                  </p>
                </div>
                <div className="bg-[#111] px-2 py-2 text-center">
                  <p className="font-display text-base font-semibold text-[#6ee6ff]">
                    {ns.today.caloriesBurned.toLocaleString()}
                  </p>
                  <p className="text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-[#999]">
                    Burned
                  </p>
                </div>
                <div className="bg-[#111] px-2 py-2 text-center">
                  <p
                    className={`font-display text-base font-semibold ${isOver ? "text-[#ff6b6b]" : "text-[#4ade80]"}`}
                  >
                    {isOver ? "+" : ""}
                    {Math.abs(remaining).toLocaleString()}
                  </p>
                  <p className="text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-[#999]">
                    {isOver ? "Over" : "Remaining"}
                  </p>
                </div>
              </div>
              {/* Progress bar */}
              <div className="h-1.5 w-full bg-[#1a1a1a] rounded-full overflow-hidden mb-1">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.min(calPct, 100)}%`,
                    background:
                      calPct > 110
                        ? "#ff6b6b"
                        : calPct > 90
                          ? "#f0a050"
                          : "#4ade80",
                  }}
                />
              </div>
              <div className="flex justify-between text-[0.6rem] text-[#999]">
                <span>
                  {calPct}% of {ns.goal.dailyCalorieTarget.toLocaleString()}{" "}
                  kcal
                </span>
                <span>{GOAL_LABELS[ns.goal.goalType] || ns.goal.goalType}</span>
              </div>
              {/* Weekly stats */}
              <div className="grid grid-cols-3 gap-3 mt-3 pt-3 border-t border-[#1e1e1e]">
                <div>
                  <p className="text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-[#999]">
                    Avg/day
                  </p>
                  <p className="font-display text-sm font-semibold text-chalk">
                    {ns.week.avgCalories}
                  </p>
                </div>
                <div>
                  <p className="text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-[#999]">
                    Logged
                  </p>
                  <p className="font-display text-sm font-semibold text-chalk">
                    {ns.week.daysLogged}/7
                  </p>
                </div>
                {ns.week.goalAdherence !== null && (
                  <div>
                    <p className="text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-[#999]">
                      Adherence
                    </p>
                    <p
                      className={`font-display text-sm font-semibold ${ns.week.goalAdherence >= 80 ? "text-[#4ade80]" : ns.week.goalAdherence >= 60 ? "text-[#f0a050]" : "text-[#ff6b6b]"}`}
                    >
                      {ns.week.goalAdherence}%
                    </p>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

      {/* Zone Distribution */}
      {zd && zd.totalClassified > 0 && (
        <div className="border border-[#1e1e1e] rounded bg-[#111] p-4">
          <h3 className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-[#999] mb-3">
            Intensity Distribution
          </h3>
          <div className="space-y-2">
            {ZONE_CONFIG.map((z) => (
              <ZoneBar
                key={z.key}
                label={z.label}
                pct={zd[z.key]}
                color={z.color}
              />
            ))}
          </div>
          <p className="text-[0.6rem] text-[#999] mt-2">
            Based on {zd.totalClassified} rides (90 days)
          </p>
        </div>
      )}

      {/* Your Next Move */}
      {recs.length > 0 && (
        <div>
          <SectionHeader color="text-glow">Your Next Move</SectionHeader>
          <div className="space-y-2">
            {recs.map((r, i) => (
              <RecCard key={i} rec={r} />
            ))}
          </div>
        </div>
      )}

      {/* Training Insights */}
      {insightCards.length > 0 && (
        <div>
          <SectionHeader>Training Insights</SectionHeader>
          <div className="space-y-2">
            {insightCards.map((ins, i) => (
              <InsightCard key={i} insight={ins} />
            ))}
          </div>
          {(insights.insights?.length ?? 0) > 8 && (
            <a
              href="/app/training"
              className="block mt-2 text-center text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-[#999] hover:text-chalk transition"
            >
              +{(insights.insights?.length ?? 0) - 8} more insights
            </a>
          )}
        </div>
      )}

      {/* Key Metrics */}
      <div className="border border-[#1e1e1e] rounded bg-[#111] p-4">
        <h3 className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-[#999] mb-3">
          Key Metrics
        </h3>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
          <KeyMetric
            label="Consistency"
            value={`${insights.consistencyScore}%`}
          />
          <KeyMetric
            label="Avg Ride"
            value={
              insights.avgRideDurationMin > 0
                ? `${insights.avgRideDurationMin} min`
                : "—"
            }
          />
          <KeyMetric
            label="Best Power (28d)"
            value={
              insights.bestRecentPower ? `${insights.bestRecentPower}w` : "—"
            }
          />
          <KeyMetric
            label="Longest Ride (28d)"
            value={
              insights.longestRecentRideMiles > 0
                ? `${insights.longestRecentRideMiles} mi`
                : "—"
            }
          />
          <KeyMetric
            label="HR Efficiency"
            value={
              insights.avgHrEfficiency
                ? `${insights.avgHrEfficiency} w/bpm`
                : "—"
            }
          />
          <KeyMetric
            label="Load Ramp"
            value={
              insights.weeklyLoadRampPct != null
                ? `${insights.weeklyLoadRampPct > 0 ? "+" : ""}${insights.weeklyLoadRampPct}%`
                : "—"
            }
          />
        </div>
      </div>

      <div className="my-1 border-t border-[#1e1e1e]" />

      {/* This Week */}
      {w && (
        <div className="border border-[#1e1e1e] rounded bg-[#111] p-3.5">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="font-display text-xs uppercase tracking-[0.14em] text-[#888]">
              This Week
            </h3>
            <span className="text-[0.75rem] font-semibold text-[#aaa]">
              {w.rides} ride{w.rides !== 1 ? "s" : ""}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-px bg-[#1a1a1a] rounded overflow-hidden">
            <StatCell
              label="Distance"
              value={`${fmtDistance(w.distance)} ${fmtDistanceUnit()}`}
            />
            <StatCell label="Time" value={fmtStatDuration(w.time)} />
            <StatCell
              label="Elevation"
              value={`${fmtElevation(w.elevation)} ${fmtElevationUnit()}`}
            />
            <StatCell
              label="Avg Power"
              value={w.avgPower ? `${Math.round(w.avgPower)} w` : "—"}
            />
            <StatCell
              label="Avg HR"
              value={w.avgHr ? `${Math.round(w.avgHr)} bpm` : "—"}
            />
            <StatCell
              label="Energy"
              value={w.energy > 0 ? `${Math.round(w.energy)} kJ` : "—"}
            />
          </div>
        </div>
      )}

      {/* Weekly Volume Trend */}
      {stats?.weeklyTrend && stats.weeklyTrend.length > 0 && (
        <WeeklyVolume weeks={stats.weeklyTrend} />
      )}

      {/* All Time */}
      {a && (
        <div className="border border-[#1e1e1e] rounded bg-[#111] p-3.5">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="font-display text-xs uppercase tracking-[0.14em] text-[#888]">
              All Time
            </h3>
            <span className="text-[0.75rem] font-semibold text-[#aaa]">
              {a.rides} ride{a.rides !== 1 ? "s" : ""}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-px bg-[#1a1a1a] rounded overflow-hidden">
            <StatCell
              label="Distance"
              value={`${fmtDistance(a.distance)} ${fmtDistanceUnit()}`}
            />
            <StatCell label="Time" value={fmtStatDuration(a.time)} />
            <StatCell
              label="Elevation"
              value={`${fmtElevation(a.elevation)} ${fmtElevationUnit()}`}
            />
            <StatCell
              label="Longest Ride"
              value={
                a.longestRide
                  ? `${fmtDistance(a.longestRide)} ${fmtDistanceUnit()}`
                  : "—"
              }
            />
            <StatCell
              label="Best Power"
              value={a.bestPower ? `${Math.round(a.bestPower)} w` : "—"}
            />
            <StatCell
              label="Total Energy"
              value={
                a.energy > 0
                  ? `${Math.round(a.energy).toLocaleString()} kJ`
                  : "—"
              }
            />
          </div>
        </div>
      )}
    </aside>
  );
}

function Header() {
  return (
    <div className="flex items-center justify-between">
      <h2 className="font-display text-sm uppercase tracking-[0.14em] text-[#aaa]">
        Cadiv Analysis
      </h2>
      <a
        href="/app/training"
        className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-glow hover:underline"
      >
        Full report
      </a>
    </div>
  );
}
