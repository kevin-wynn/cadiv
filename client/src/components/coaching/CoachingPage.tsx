import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";
import type { ForecastReport } from "../../lib/types";
import { ForecastPanel } from "../shared/WeatherBadge";

// ═══════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════

interface PlanSummary {
  id: string;
  name: string;
  phase: string;
  weekCurrent: number;
  weekCount: number;
  status: string;
  weeklyHoursTarget: number;
  weeklyTssTarget: number;
  ftpTarget: number | null;
  methodology: string;
  summary: string;
  startDate: string;
  endDate: string;
}

interface WorkoutView {
  id: string;
  title: string;
  description: string;
  type: string;
  durationMin: number;
  tssTarget: number | null;
  intensityLow: number | null;
  intensityHigh: number | null;
  powerTargetLow: number | null;
  powerTargetHigh: number | null;
  intervals: any;
  date: string;
  dayOfWeek: number;
  weekNumber: number;
  status: string;
  activityId: string | null;
  actualTss: number | null;
  coachNote: string | null;
}

interface MessageView {
  id: string;
  type: string;
  title: string;
  body: string;
  mood: string;
  read: boolean;
  createdAt: string;
  technique: string | null;
}

interface GoalView {
  id: string;
  type: string;
  title: string;
  target: string;
  unit: string;
  current: string | null;
  deadline: string | null;
  status: string;
  coachTake: string | null;
  progressPct: number;
}

interface WeekProgress {
  scheduledWorkouts: number;
  completedWorkouts: number;
  skippedWorkouts: number;
  tssTarget: number;
  tssActual: number;
  hoursTarget: number;
  hoursActual: number;
  compliancePct: number;
}

interface CoachStatus {
  mood: string;
  headline: string;
  subtext: string;
}

interface StreakView {
  current: number;
  longest: number;
  lastRideDate: string | null;
}

interface CoachingProfile {
  personality: string;
  primaryGoal: string;
  goalDescription: string | null;
  weeklyHoursAvailable: number;
  preferredDays: number[];
  hasTrainer: boolean;
  ageBracket: string;
  experienceLevel: string;
  hasPowerMeter: boolean;
  hasHeartRateMonitor: boolean;
  weight: number | null;
  coachName: string;
  currentStreak: number;
  longestStreak: number;
}

interface CoachDashboard {
  plan: PlanSummary | null;
  todayWorkout: WorkoutView | null;
  upcomingWorkouts: WorkoutView[];
  recentMessages: MessageView[];
  goals: GoalView[];
  weekProgress: WeekProgress;
  coachStatus: CoachStatus;
  coachingProfile: CoachingProfile;
  hasProfile: boolean;
  streak: StreakView;
}

// ═══════════════════════════════════════════════════════════════
// MOOD COLORS
// ═══════════════════════════════════════════════════════════════

const MOOD_CONFIG: Record<
  string,
  { color: string; bg: string; border: string; emoji: string }
> = {
  fired_up: {
    color: "#ff4d1f",
    bg: "bg-[#1a0f09]",
    border: "border-[#3a1a0f]",
    emoji: "🔥",
  },
  proud: {
    color: "#4ade80",
    bg: "bg-[#0a1a0f]",
    border: "border-[#1a3a1a]",
    emoji: "💪",
  },
  tough_love: {
    color: "#ff6b6b",
    bg: "bg-[#1a0a0a]",
    border: "border-[#3a1a1a]",
    emoji: "⚡",
  },
  chill: {
    color: "#6ee6ff",
    bg: "bg-[#0a1215]",
    border: "border-[#0e2a30]",
    emoji: "😎",
  },
  serious: {
    color: "#f0a050",
    bg: "bg-[#150f07]",
    border: "border-[#2a2215]",
    emoji: "📊",
  },
  celebratory: {
    color: "#c060ff",
    bg: "bg-[#150a1a]",
    border: "border-[#2a1a3a]",
    emoji: "🎉",
  },
};

const WORKOUT_COLORS: Record<string, { color: string; bg: string }> = {
  recovery: { color: "#3a5a3a", bg: "bg-[#0a120a]" },
  endurance: { color: "#6ee6ff", bg: "bg-[#0a1215]" },
  sweetspot: { color: "#f0a050", bg: "bg-[#150f07]" },
  threshold: { color: "#ff6b6b", bg: "bg-[#1a0a0a]" },
  vo2max: { color: "#c060ff", bg: "bg-[#150a1a]" },
  rest: { color: "#555", bg: "bg-[#0a0a0a]" },
};

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const TECHNIQUE_LABELS: Record<string, { label: string; color: string }> = {
  "4C": { label: "4C Framework", color: "#6ee6ff" },
  "4S": { label: "4S Method", color: "#4ade80" },
  MI: { label: "Motivational Interviewing", color: "#c060ff" },
  feed_forward: { label: "Feed Forward", color: "#f0a050" },
  GROW: { label: "GROW Model", color: "#6ee6ff" },
  SFBC: { label: "Solution-Focused", color: "#4ade80" },
  AI_4D: { label: "Appreciative Inquiry", color: "#ff4d1f" },
  SDT: { label: "Self-Determination", color: "#c060ff" },
  nudge: { label: "Nudge", color: "#f0a050" },
  CBT: { label: "Cognitive Reframe", color: "#ff6b6b" },
  PERMA: { label: "Positive Psych", color: "#4ade80" },
};

// ═══════════════════════════════════════════════════════════════
// STREAK BADGE
// ═══════════════════════════════════════════════════════════════

function StreakBadge({ streak }: { streak: StreakView }) {
  return (
    <div className="border border-[#1e1e1e] rounded bg-[#111] p-4">
      <h3 className="font-display text-sm font-bold uppercase tracking-[0.12em] text-[#999] mb-3">
        🔥 Ride Streak
      </h3>
      <div className="flex items-center gap-6">
        <div className="text-center">
          <p
            className="font-display text-2xl font-bold"
            style={{
              color:
                streak.current >= 7
                  ? "#4ade80"
                  : streak.current >= 3
                    ? "#f0a050"
                    : streak.current > 0
                      ? "#6ee6ff"
                      : "#555",
            }}
          >
            {streak.current}
          </p>
          <p className="text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-[#888] mt-0.5">
            Current
          </p>
        </div>
        <div className="h-8 w-px bg-[#1e1e1e]" />
        <div className="text-center">
          <p className="font-display text-2xl font-bold text-chalk">
            {streak.longest}
          </p>
          <p className="text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-[#888] mt-0.5">
            Best
          </p>
        </div>
        <div className="h-8 w-px bg-[#1e1e1e]" />
        <div className="flex-1 min-w-0">
          <p className="text-[0.72rem] text-[#bbb]">
            {streak.current >= 14
              ? "Legendary consistency. You're in rare territory."
              : streak.current >= 7
                ? "One week strong. The compound interest is real."
                : streak.current >= 3
                  ? "Streak alive. Keep it going."
                  : streak.current > 0
                    ? "It begins. Ride tomorrow to keep it going."
                    : "Ride today to start your streak."}
          </p>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// COACH STATUS HERO
// ═══════════════════════════════════════════════════════════════

function CoachStatusHero({
  status,
  plan,
}: {
  status: CoachStatus;
  plan: PlanSummary | null;
}) {
  const mood = MOOD_CONFIG[status.mood] || MOOD_CONFIG.serious;

  return (
    <div className={`border rounded p-5 ${mood.bg} ${mood.border}`}>
      <div className="flex items-start gap-4">
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-2xl"
          style={{
            background: mood.color + "18",
            border: `1px solid ${mood.color}33`,
          }}
        >
          {mood.emoji}
        </div>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold text-chalk">
            {status.headline}
          </h2>
          <p className="text-[0.78rem] mt-0.5" style={{ color: mood.color }}>
            {status.subtext}
          </p>
          {plan && (
            <div className="flex items-center gap-3 mt-2">
              <span className="text-[0.68rem] font-semibold uppercase tracking-[0.1em] text-[#888]">
                {plan.name}
              </span>
              <span className="text-[0.65rem] text-[#666]">·</span>
              <span className="text-[0.68rem] text-[#888]">
                Week {plan.weekCurrent}/{plan.weekCount}
              </span>
              <span className="text-[0.65rem] text-[#666]">·</span>
              <span
                className="text-[0.65rem] font-bold uppercase tracking-[0.08em]"
                style={{ color: mood.color }}
              >
                {plan.phase}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// TODAY'S WORKOUT
// ═══════════════════════════════════════════════════════════════

function WorkoutDetail({
  workout,
  color,
}: {
  workout: WorkoutView;
  color: string;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 mt-2">
        <span className="text-[0.78rem] text-[#aaa]">
          ⏱ {workout.durationMin} min
        </span>
        {workout.tssTarget && (
          <span className="text-[0.78rem] text-[#aaa]">
            📊 ~{workout.tssTarget} TSS
          </span>
        )}
        {workout.powerTargetLow && workout.powerTargetHigh && (
          <span className="text-[0.78rem] font-semibold" style={{ color }}>
            ⚡ {workout.powerTargetLow}-{workout.powerTargetHigh}w
          </span>
        )}
        {workout.intensityLow && workout.intensityHigh && (
          <span className="text-[0.72rem] text-[#888]">
            IF: {workout.intensityLow.toFixed(2)}-
            {workout.intensityHigh.toFixed(2)}
          </span>
        )}
      </div>

      <p className="text-[0.78rem] text-[#bbb] leading-relaxed mt-3 whitespace-pre-line">
        {workout.description}
      </p>

      {workout.intervals && (workout.intervals as any[]).length > 0 && (
        <div className="mt-3 border border-[#1e1e1e] rounded bg-[#0a0a0a] p-3">
          <p className="text-[0.65rem] font-bold uppercase tracking-[0.1em] text-[#888] mb-2">
            Workout Structure
          </p>
          <div className="space-y-1.5">
            {(workout.intervals as any[]).map((interval: any, i: number) => {
              const typeLabel =
                interval.type === "warmup"
                  ? "🔥 Warm Up"
                  : interval.type === "cooldown"
                    ? "❄️ Cool Down"
                    : interval.type === "work"
                      ? "💥 Work"
                      : interval.type;
              const powerWatts =
                interval.power && workout.powerTargetHigh
                  ? Math.round(
                      interval.power *
                        (workout.powerTargetHigh /
                          (workout.intensityHigh || 1)),
                    )
                  : null;
              return (
                <div key={i} className="flex items-center gap-2 text-[0.75rem]">
                  <span className="text-[#999] w-24 shrink-0">{typeLabel}</span>
                  <span className="text-chalk font-semibold">
                    {interval.duration} min
                  </span>
                  {interval.power && (
                    <span style={{ color }}>
                      {Math.round(interval.power * 100)}% FTP
                      {powerWatts ? ` (~${powerWatts}w)` : ""}
                    </span>
                  )}
                  {interval.reps && interval.reps > 1 && (
                    <span className="text-ember font-bold">
                      ×{interval.reps}
                    </span>
                  )}
                  {interval.rest && (
                    <span className="text-[#666]">
                      ({interval.rest} min recovery between)
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {workout.coachNote && (
        <p className="text-[0.72rem] text-[#999] mt-2 italic">
          💬 {workout.coachNote}
        </p>
      )}
    </>
  );
}

function TodayWorkout({
  workout,
  upcomingWorkouts,
  onSkip,
}: {
  workout: WorkoutView | null;
  upcomingWorkouts: WorkoutView[];
  onSkip: (id: string) => void;
}) {
  const nextWorkout = upcomingWorkouts.length > 0 ? upcomingWorkouts[0] : null;

  if (!workout) {
    // Rest day — but show what's coming next
    return (
      <div className="border border-[#1e1e1e] rounded bg-[#111] p-5">
        <h3 className="font-display text-sm font-bold uppercase tracking-[0.12em] text-[#999] mb-2">
          Today — Rest Day
        </h3>
        <div className="py-2">
          <p className="text-[0.82rem] text-[#bbb]">
            No workout scheduled. Recovery is where adaptation happens — your
            body is building the fitness you earned.
          </p>
        </div>

        {nextWorkout &&
          (() => {
            const nwc =
              WORKOUT_COLORS[nextWorkout.type] || WORKOUT_COLORS.endurance;
            const nextDate = new Date(nextWorkout.date);
            const dayName = DAY_NAMES[nextWorkout.dayOfWeek];
            const dateStr = nextDate.toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            });

            return (
              <div className="mt-4 border-t border-[#1e1e1e] pt-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-[0.72rem] font-bold uppercase tracking-[0.1em] text-[#999]">
                    Next Up — {dayName} {dateStr}
                  </h4>
                  <span
                    className="text-[0.65rem] font-bold uppercase tracking-[0.1em] px-2 py-0.5 rounded-sm border"
                    style={{ color: nwc.color, borderColor: nwc.color + "44" }}
                  >
                    {nextWorkout.type}
                  </span>
                </div>
                <h4 className="font-display text-lg font-bold text-chalk">
                  {nextWorkout.title}
                </h4>
                <WorkoutDetail workout={nextWorkout} color={nwc.color} />
              </div>
            );
          })()}
      </div>
    );
  }

  const wc = WORKOUT_COLORS[workout.type] || WORKOUT_COLORS.endurance;

  return (
    <div className="border border-[#1e1e1e] rounded bg-[#111] overflow-hidden">
      <div className="p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display text-sm font-bold uppercase tracking-[0.12em] text-[#999]">
            Today's Workout
          </h3>
          <span
            className="text-[0.65rem] font-bold uppercase tracking-[0.1em] px-2 py-0.5 rounded-sm border"
            style={{ color: wc.color, borderColor: wc.color + "44" }}
          >
            {workout.type}
          </span>
        </div>

        <h4 className="font-display text-xl font-bold text-chalk">
          {workout.title}
        </h4>
        <WorkoutDetail workout={workout} color={wc.color} />

        {workout.status === "scheduled" && (
          <div className="flex items-center gap-3 mt-4">
            <button
              onClick={() => onSkip(workout.id)}
              className="text-[0.72rem] font-semibold text-[#888] hover:text-[#ff6b6b] transition"
            >
              Skip workout
            </button>
          </div>
        )}

        {workout.status === "completed" && (
          <div className="mt-4 flex items-center gap-2">
            <span className="text-[#4ade80] text-sm">✓</span>
            <span className="text-[0.78rem] font-semibold text-[#4ade80]">
              Completed
            </span>
            {workout.actualTss && (
              <span className="text-[0.72rem] text-[#888]">
                · {workout.actualTss} TSS
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// WEEK PROGRESS
// ═══════════════════════════════════════════════════════════════

function WeekProgressCard({ progress }: { progress: WeekProgress }) {
  const compColor =
    progress.compliancePct >= 80
      ? "#4ade80"
      : progress.compliancePct >= 50
        ? "#f0a050"
        : "#ff6b6b";

  return (
    <div className="border border-[#1e1e1e] rounded bg-[#111] p-4">
      <h3 className="font-display text-sm font-bold uppercase tracking-[0.12em] text-[#999] mb-3">
        This Week
      </h3>
      <div className="grid grid-cols-4 gap-px bg-[#1a1a1a] rounded overflow-hidden">
        <div className="bg-[#111] p-2.5 text-center">
          <p className="text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-[#999]">
            Compliance
          </p>
          <p
            className="font-display text-base font-bold mt-0.5"
            style={{ color: compColor }}
          >
            {progress.compliancePct}%
          </p>
        </div>
        <div className="bg-[#111] p-2.5 text-center">
          <p className="text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-[#999]">
            Workouts
          </p>
          <p className="font-display text-base font-bold text-chalk mt-0.5">
            {progress.completedWorkouts}/{progress.scheduledWorkouts}
          </p>
        </div>
        <div className="bg-[#111] p-2.5 text-center">
          <p className="text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-[#999]">
            Hours
          </p>
          <p className="font-display text-base font-bold text-chalk mt-0.5">
            {progress.hoursActual}/{progress.hoursTarget}
          </p>
        </div>
        <div className="bg-[#111] p-2.5 text-center">
          <p className="text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-[#999]">
            TSS
          </p>
          <p className="font-display text-base font-bold text-chalk mt-0.5">
            {progress.tssActual}/{progress.tssTarget}
          </p>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// UPCOMING WORKOUTS
// ═══════════════════════════════════════════════════════════════

function UpcomingWorkouts({ workouts }: { workouts: WorkoutView[] }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (workouts.length === 0) return null;

  return (
    <div className="border border-[#1e1e1e] rounded bg-[#111] p-4">
      <h3 className="font-display text-sm font-bold uppercase tracking-[0.12em] text-[#999] mb-3">
        Your Schedule
      </h3>
      <div className="space-y-2">
        {workouts.map((w) => {
          const wc = WORKOUT_COLORS[w.type] || WORKOUT_COLORS.endurance;
          const date = new Date(w.date);
          const dayName = DAY_NAMES[w.dayOfWeek];
          const dateStr = date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          });
          const isExpanded = expandedId === w.id;

          return (
            <div
              key={w.id}
              className="border border-[#1a1a1a] rounded bg-[#0e0e0e] overflow-hidden"
            >
              <button
                onClick={() => setExpandedId(isExpanded ? null : w.id)}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-[#141414] transition"
              >
                <div
                  className="w-1 h-8 rounded-sm shrink-0"
                  style={{ background: wc.color }}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[0.78rem] font-semibold text-chalk truncate">
                    {w.title}
                  </p>
                  <p className="text-[0.65rem] text-[#888]">
                    {dayName} {dateStr} · {w.durationMin} min
                    {w.powerTargetLow && w.powerTargetHigh
                      ? ` · ${w.powerTargetLow}-${w.powerTargetHigh}w`
                      : ""}
                    {w.tssTarget ? ` · ~${w.tssTarget} TSS` : ""}
                  </p>
                </div>
                <span
                  className="text-[0.6rem] font-bold uppercase tracking-[0.08em] shrink-0"
                  style={{ color: wc.color }}
                >
                  {w.type}
                </span>
                <span className="text-[0.65rem] text-[#666] shrink-0">
                  {isExpanded ? "▲" : "▼"}
                </span>
              </button>

              {isExpanded && (
                <div className="px-4 pb-4 border-t border-[#1a1a1a]">
                  <div className="pt-3">
                    <WorkoutDetail workout={w} color={wc.color} />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// COACH MESSAGES
// ═══════════════════════════════════════════════════════════════

function CoachMessages({
  messages,
  onMarkRead,
}: {
  messages: MessageView[];
  onMarkRead: (id: string) => void;
}) {
  const [showAll, setShowAll] = useState(false);

  if (messages.length === 0) return null;

  const VISIBLE_COUNT = 2;
  const recentMessages = showAll ? messages : messages.slice(0, VISIBLE_COUNT);
  const hasMore = messages.length > VISIBLE_COUNT;

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-display text-sm font-bold uppercase tracking-[0.12em] text-[#999]">
          From Your Coach
        </h3>
        <span className="text-[0.62rem] text-[#666]">
          {messages.filter((m) => !m.read).length > 0
            ? `${messages.filter((m) => !m.read).length} unread`
            : ""}
        </span>
      </div>
      <div className="space-y-3">
        {recentMessages.map((msg, i) => {
          const mc = MOOD_CONFIG[msg.mood] || MOOD_CONFIG.serious;
          const date = new Date(msg.createdAt);
          const timeStr = date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          });
          const isFaded = showAll && i >= VISIBLE_COUNT;

          return (
            <div
              key={msg.id}
              className={`border rounded p-4 transition-opacity ${mc.bg} ${mc.border} ${!msg.read ? "border-l-2" : ""} ${isFaded ? "opacity-60" : ""}`}
              style={!msg.read ? { borderLeftColor: mc.color } : undefined}
              onClick={() => !msg.read && onMarkRead(msg.id)}
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm">{mc.emoji}</span>
                  <h4 className="text-[0.82rem] font-bold text-chalk">
                    {msg.title}
                  </h4>
                  {!msg.read && (
                    <span
                      className="text-[0.55rem] font-bold uppercase tracking-[0.1em] px-1.5 py-0.5 rounded-sm"
                      style={{ color: mc.color, background: mc.color + "15" }}
                    >
                      New
                    </span>
                  )}
                </div>
                <span className="text-[0.62rem] text-[#666] shrink-0">
                  {timeStr}
                </span>
              </div>
              <p className="text-[0.78rem] text-[#bbb] leading-relaxed whitespace-pre-line">
                {msg.body}
              </p>
              {msg.technique && TECHNIQUE_LABELS[msg.technique] && (
                <div className="mt-2.5 pt-2 border-t border-[#1a1a1a] flex items-center gap-2">
                  <span
                    className="text-[0.65rem] font-bold uppercase tracking-[0.1em] px-2 py-1 rounded"
                    style={{
                      color: TECHNIQUE_LABELS[msg.technique].color,
                      borderColor: TECHNIQUE_LABELS[msg.technique].color + "40",
                      background: TECHNIQUE_LABELS[msg.technique].color + "15",
                      border: `1px solid ${TECHNIQUE_LABELS[msg.technique].color}40`,
                    }}
                  >
                    {TECHNIQUE_LABELS[msg.technique].label}
                  </span>
                  <span className="text-[0.6rem] text-[#555] italic">
                    coaching technique
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {hasMore && !showAll && (
        <button
          onClick={() => setShowAll(true)}
          className="w-full mt-3 py-2 text-[0.72rem] font-semibold text-[#888] hover:text-chalk transition border border-[#1e1e1e] rounded bg-[#0e0e0e] hover:border-[#333]"
        >
          Show {messages.length - VISIBLE_COUNT} older messages
        </button>
      )}
      {showAll && hasMore && (
        <button
          onClick={() => setShowAll(false)}
          className="w-full mt-3 py-2 text-[0.72rem] font-semibold text-[#666] hover:text-chalk transition"
        >
          Hide older messages
        </button>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// GOALS
// ═══════════════════════════════════════════════════════════════

function GoalsSection({ goals }: { goals: GoalView[] }) {
  if (goals.length === 0) return null;

  return (
    <div className="border border-[#1e1e1e] rounded bg-[#111] p-4">
      <h3 className="font-display text-sm font-bold uppercase tracking-[0.12em] text-[#999] mb-3">
        Goals
      </h3>
      <div className="space-y-3">
        {goals.map((goal) => {
          const barColor =
            goal.progressPct >= 80
              ? "#4ade80"
              : goal.progressPct >= 50
                ? "#f0a050"
                : goal.progressPct >= 25
                  ? "#6ee6ff"
                  : "#ff6b6b";

          return (
            <div
              key={goal.id}
              className="border border-[#1a1a1a] rounded bg-[#0e0e0e] p-3"
            >
              <div className="flex items-center justify-between">
                <p className="text-[0.78rem] font-bold text-chalk">
                  {goal.title}
                </p>
                <span
                  className="text-[0.72rem] font-display font-bold"
                  style={{ color: barColor }}
                >
                  {goal.progressPct}%
                </span>
              </div>
              <div className="mt-2 h-1.5 bg-[#1a1a1a] rounded-sm overflow-hidden">
                <div
                  className="h-full rounded-sm transition-all duration-500"
                  style={{
                    width: `${Math.max(goal.progressPct, 2)}%`,
                    background: barColor,
                  }}
                />
              </div>
              {goal.coachTake && (
                <p className="text-[0.68rem] text-[#888] mt-2 italic">
                  {goal.coachTake}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// NUTRITION FUEL CARD (coaching sidebar)
// ═══════════════════════════════════════════════════════════════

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

function NutritionFuelCard({ ns }: { ns: NutritionSnapshot }) {
  // Safe defaults — API may return null/undefined for any field
  const eaten = ns.caloriesEaten ?? 0;
  const target = ns.dailyCalorieTarget ?? 0;
  const burned = ns.caloriesBurned ?? 0;
  const remaining = ns.remaining ?? target - eaten + burned;
  const weekDays = ns.weekDaysLogged ?? 0;
  const weekAdh = ns.weekAdherence;
  const protG = ns.proteinGrams ?? 0;
  const carbG = ns.carbGrams ?? 0;
  const fatG = ns.fatGrams ?? 0;
  const protMax = ns.proteinTarget ?? 0;
  const carbMax = ns.carbTarget ?? 0;
  const fatMax = ns.fatTarget ?? 0;

  const hasGoal = target > 0;
  const hasData = eaten > 0 || weekDays > 0;

  // Empty state
  if (!hasGoal && !hasData) {
    return (
      <div className="border border-[#1e1e1e] rounded bg-[#111] p-4">
        <h3 className="font-display text-sm font-bold uppercase tracking-[0.12em] text-[#999] mb-3">
          🍽 Nutrition & Fuel
        </h3>
        <p className="text-[0.75rem] text-[#888] mb-2">
          No nutrition data yet.
        </p>
        <a
          href="/app/nutrition"
          className="text-[0.65rem] font-semibold text-emerald-400 hover:text-emerald-300 transition"
        >
          Set up nutrition →
        </a>
      </div>
    );
  }

  const pct = target > 0 ? Math.min(eaten / target, 1) : 0;
  const isOver = remaining < 0;
  const barColor =
    pct > 0.95 ? "bg-red-500" : pct > 0.8 ? "bg-amber-500" : "bg-emerald-500";

  const macros = [
    { label: "P", val: protG, max: protMax, color: "#60a5fa" },
    { label: "C", val: carbG, max: carbMax, color: "#f0a050" },
    { label: "F", val: fatG, max: fatMax, color: "#f87171" },
  ];

  return (
    <div className="border border-[#1e1e1e] rounded bg-[#111] p-4">
      <h3 className="font-display text-sm font-bold uppercase tracking-[0.12em] text-[#999] mb-3">
        🍽 Nutrition & Fuel
      </h3>

      {/* Calorie balance */}
      <div className="grid grid-cols-3 gap-2 text-center mb-3">
        <div>
          <p className="font-display text-base font-bold text-chalk">
            {eaten.toLocaleString()}
          </p>
          <p className="text-[0.55rem] font-semibold uppercase tracking-[0.1em] text-[#888]">
            Eaten
          </p>
        </div>
        <div>
          <p className="font-display text-base font-bold text-cyan-400">
            {burned.toLocaleString()}
          </p>
          <p className="text-[0.55rem] font-semibold uppercase tracking-[0.1em] text-[#888]">
            Burned
          </p>
        </div>
        <div>
          <p
            className={`font-display text-base font-bold ${isOver ? "text-red-400" : "text-emerald-400"}`}
          >
            {target > 0 ? Math.abs(remaining).toLocaleString() : "—"}
          </p>
          <p className="text-[0.55rem] font-semibold uppercase tracking-[0.1em] text-[#888]">
            {isOver ? "Over" : "Left"}
          </p>
        </div>
      </div>

      {/* Progress bar */}
      {target > 0 && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1a1a1a] mb-3">
          <div
            className={`h-full rounded-full transition-all ${barColor}`}
            style={{ width: `${Math.min(pct * 100, 100)}%` }}
          />
        </div>
      )}

      {/* Macro mini-bars */}
      {protMax > 0 && (
        <div className="space-y-1.5 mb-3">
          {macros.map((m) => {
            const mPct = m.max > 0 ? Math.min((m.val / m.max) * 100, 100) : 0;
            return (
              <div key={m.label} className="flex items-center gap-2">
                <span
                  className="text-[0.6rem] font-bold w-3"
                  style={{ color: m.color }}
                >
                  {m.label}
                </span>
                <div className="flex-1 h-1 overflow-hidden rounded-full bg-[#1a1a1a]">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${mPct}%`, background: m.color }}
                  />
                </div>
                <span className="text-[0.6rem] text-[#888] w-14 text-right">
                  {Math.round(m.val)}/{m.max}g
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Weekly stats */}
      <div className="flex items-center justify-between text-[0.65rem] text-[#888] border-t border-[#1a1a1a] pt-2">
        <span>{weekDays}/7 days logged</span>
        {weekAdh != null && weekAdh > 0 && (
          <span
            className={
              weekAdh >= 80
                ? "text-emerald-400"
                : weekAdh >= 50
                  ? "text-amber-400"
                  : "text-red-400"
            }
          >
            {weekAdh}% adherence
          </span>
        )}
      </div>

      <a
        href="/app/nutrition"
        className="mt-2 inline-block text-[0.65rem] font-semibold text-emerald-400 hover:text-emerald-300 transition"
      >
        Details →
      </a>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// PLAN SUMMARY
// ═══════════════════════════════════════════════════════════════

function PlanSummaryCard({ plan }: { plan: PlanSummary }) {
  const start = new Date(plan.startDate).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
  const end = new Date(plan.endDate).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });

  return (
    <div className="border border-[#1e1e1e] rounded bg-[#111] p-4">
      <h3 className="font-display text-sm font-bold uppercase tracking-[0.12em] text-[#999] mb-2">
        Training Plan
      </h3>
      <h4 className="font-display text-base font-bold text-chalk">
        {plan.name}
      </h4>
      <div className="flex items-center gap-3 mt-1.5">
        <span className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-glow">
          {plan.phase}
        </span>
        <span className="text-[0.62rem] text-[#555]">·</span>
        <span className="text-[0.68rem] text-[#888]">{plan.methodology}</span>
        <span className="text-[0.62rem] text-[#555]">·</span>
        <span className="text-[0.68rem] text-[#888]">
          {start} – {end}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-px bg-[#1a1a1a] rounded overflow-hidden mt-3">
        <div className="bg-[#111] p-2 text-center">
          <p className="text-[0.55rem] font-semibold uppercase tracking-[0.1em] text-[#888]">
            Weekly Hours
          </p>
          <p className="font-display text-sm font-bold text-chalk mt-0.5">
            {plan.weeklyHoursTarget}h
          </p>
        </div>
        <div className="bg-[#111] p-2 text-center">
          <p className="text-[0.55rem] font-semibold uppercase tracking-[0.1em] text-[#888]">
            Weekly TSS
          </p>
          <p className="font-display text-sm font-bold text-chalk mt-0.5">
            {plan.weeklyTssTarget}
          </p>
        </div>
        <div className="bg-[#111] p-2 text-center">
          <p className="text-[0.55rem] font-semibold uppercase tracking-[0.1em] text-[#888]">
            FTP Target
          </p>
          <p className="font-display text-sm font-bold text-chalk mt-0.5">
            {plan.ftpTarget ? `${plan.ftpTarget}w` : "—"}
          </p>
        </div>
      </div>
      <p className="text-[0.72rem] text-[#999] leading-relaxed mt-3">
        {plan.summary}
      </p>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// ONBOARDING CONSTANTS
// ═══════════════════════════════════════════════════════════════

const PERSONALITIES = [
  {
    id: "chill",
    emoji: "😎",
    label: "The Chill Guide",
    desc: "Relaxed, supportive, no pressure. Encourages without guilt-tripping missed sessions.",
  },
  {
    id: "balanced",
    emoji: "🎯",
    label: "The Balanced Coach",
    desc: "Direct but fair. Celebrates your wins, holds you accountable, backed by science.",
  },
  {
    id: "tough_love",
    emoji: "💪",
    label: "Tough Love",
    desc: "No sugarcoating. Tells you what you need to hear, not what you want to hear.",
  },
  {
    id: "drill_sergeant",
    emoji: "🪖",
    label: "The Drill Sergeant",
    desc: "Full Bob Knight mode. Yells at you, demands excellence. Not for the faint of heart.",
  },
  {
    id: "science_nerd",
    emoji: "🧬",
    label: "The Data Scientist",
    desc: "All numbers. VO2max, CTL decay constants, periodization theory. Evidence-based.",
  },
];

const GOALS = [
  {
    id: "weight_loss",
    emoji: "⚖️",
    label: "Lose Weight",
    desc: "Sustainable riding habit that burns calories and builds metabolism",
  },
  {
    id: "general_fitness",
    emoji: "💚",
    label: "General Fitness",
    desc: "Get healthier, feel better on the bike, build consistent habits",
  },
  {
    id: "ftp_building",
    emoji: "⚡",
    label: "Build FTP",
    desc: "Push your Functional Threshold Power higher with structured intensity",
  },
  {
    id: "endurance",
    emoji: "🛣️",
    label: "Build Endurance",
    desc: "Go longer and farther — centuries, gran fondos, multi-day rides",
  },
  {
    id: "racing",
    emoji: "🏆",
    label: "Race Prep",
    desc: "Get race-ready with periodized training, intervals, and peak timing",
  },
  {
    id: "gran_fondo",
    emoji: "🚴",
    label: "Gran Fondo / Event",
    desc: "Train for a specific upcoming event or organized ride",
  },
  {
    id: "just_ride",
    emoji: "🌅",
    label: "Just Ride",
    desc: "No specific goal — just want some structure and accountability",
  },
];

const AGE_BRACKETS = [
  { id: "under_25", label: "Under 25" },
  { id: "25-30", label: "25–30" },
  { id: "30-40", label: "30–40" },
  { id: "40-50", label: "40–50" },
  { id: "50-60", label: "50–60" },
  { id: "60_plus", label: "60+" },
];

const EXP_LEVELS = [
  {
    id: "beginner",
    label: "Beginner",
    desc: "New to cycling or structured training",
  },
  {
    id: "intermediate",
    label: "Intermediate",
    desc: "Ride regularly, some structure",
  },
  {
    id: "experienced",
    label: "Experienced",
    desc: "Years of consistent training",
  },
  { id: "racer", label: "Racer", desc: "Active racing or ex-racer" },
];

// ═══════════════════════════════════════════════════════════════
// ONBOARDING FLOW
// ═══════════════════════════════════════════════════════════════

function OnboardingFlow({
  onComplete,
  saving,
}: {
  onComplete: (p: Partial<CoachingProfile>) => void;
  saving: boolean;
}) {
  const [step, setStep] = useState(0);
  const [personality, setPersonality] = useState("balanced");
  const [primaryGoal, setPrimaryGoal] = useState("general_fitness");
  const [goalDescription, setGoalDescription] = useState("");
  const [weeklyHours, setWeeklyHours] = useState(5);
  const [ageBracket, setAgeBracket] = useState("30-40");
  const [experienceLevel, setExperienceLevel] = useState("intermediate");
  const [hasTrainer, setHasTrainer] = useState(false);
  const [hasPowerMeter, setHasPowerMeter] = useState(false);

  const steps = ["personality", "goal", "details", "confirm"];

  const handleFinish = () => {
    onComplete({
      personality,
      primaryGoal,
      goalDescription: goalDescription || null,
      weeklyHoursAvailable: weeklyHours,
      ageBracket,
      experienceLevel,
      hasTrainer,
      hasPowerMeter,
    });
  };

  return (
    <div className="max-w-2xl mx-auto">
      {/* Progress dots */}
      <div className="flex items-center justify-center gap-2 mb-8">
        {steps.map((s, i) => (
          <div
            key={s}
            className={`h-2 rounded-full transition-all ${i === step ? "w-8 bg-ember" : i < step ? "w-2 bg-[#4ade80]" : "w-2 bg-[#2a2a2a]"}`}
          />
        ))}
      </div>

      {step === 0 && (
        <div className="cadiv-fade-up">
          <div className="text-center mb-6">
            <h2 className="font-display text-xl font-bold text-chalk">
              Pick Your Coach
            </h2>
            <p className="text-[0.82rem] text-[#999] mt-1">
              Choose the coaching style that works for you.
            </p>
          </div>
          <div className="space-y-2">
            {PERSONALITIES.map((p) => (
              <button
                key={p.id}
                onClick={() => setPersonality(p.id)}
                className={`w-full text-left border rounded p-4 transition ${personality === p.id ? "border-ember bg-[#1a0f09]" : "border-[#1e1e1e] bg-[#111] hover:border-[#333]"}`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{p.emoji}</span>
                  <div>
                    <p
                      className={`text-[0.85rem] font-bold ${personality === p.id ? "text-ember" : "text-chalk"}`}
                    >
                      {p.label}
                    </p>
                    <p className="text-[0.72rem] text-[#888] mt-0.5">
                      {p.desc}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
          <button
            onClick={() => setStep(1)}
            className="mt-6 w-full rounded bg-ember px-6 py-3 text-sm font-bold text-chalk transition hover:brightness-110"
          >
            Next →
          </button>
        </div>
      )}

      {step === 1 && (
        <div className="cadiv-fade-up">
          <div className="text-center mb-6">
            <h2 className="font-display text-xl font-bold text-chalk">
              What's Your Goal?
            </h2>
            <p className="text-[0.82rem] text-[#999] mt-1">
              This shapes your entire training plan.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {GOALS.map((g) => (
              <button
                key={g.id}
                onClick={() => setPrimaryGoal(g.id)}
                className={`text-left border rounded p-3.5 transition ${primaryGoal === g.id ? "border-ember bg-[#1a0f09]" : "border-[#1e1e1e] bg-[#111] hover:border-[#333]"}`}
              >
                <div className="flex items-start gap-2.5">
                  <span className="text-lg mt-0.5">{g.emoji}</span>
                  <div>
                    <p
                      className={`text-[0.82rem] font-bold ${primaryGoal === g.id ? "text-ember" : "text-chalk"}`}
                    >
                      {g.label}
                    </p>
                    <p className="text-[0.68rem] text-[#888] mt-0.5 leading-relaxed">
                      {g.desc}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
          <div className="mt-4">
            <label className="text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-[#888] block mb-1.5">
              Tell me more (optional)
            </label>
            <textarea
              value={goalDescription}
              onChange={(e) => setGoalDescription(e.target.value)}
              placeholder="e.g. 'I want to lose 20lbs by summer' or 'Training for the Hotter'n Hell Hundred'"
              className="w-full bg-[#0e0e0e] border border-[#2a2a2a] rounded px-3 py-2.5 text-[0.82rem] text-chalk placeholder:text-[#555] focus:outline-none focus:border-ember resize-none"
              rows={2}
            />
          </div>
          <div className="flex gap-3 mt-6">
            <button
              onClick={() => setStep(0)}
              className="rounded border border-[#2a2a2a] bg-[#111] px-5 py-3 text-sm font-semibold text-[#888] transition hover:text-chalk"
            >
              ← Back
            </button>
            <button
              onClick={() => setStep(2)}
              className="flex-1 rounded bg-ember px-6 py-3 text-sm font-bold text-chalk transition hover:brightness-110"
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="cadiv-fade-up">
          <div className="text-center mb-6">
            <h2 className="font-display text-xl font-bold text-chalk">
              About You
            </h2>
            <p className="text-[0.82rem] text-[#999] mt-1">
              Helps me build a plan that fits your life.
            </p>
          </div>
          <div className="space-y-5">
            <div>
              <label className="text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-[#888] block mb-2">
                Hours per week available to ride
              </label>
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min={1}
                  max={15}
                  step={0.5}
                  value={weeklyHours}
                  onChange={(e) => setWeeklyHours(parseFloat(e.target.value))}
                  className="flex-1 accent-ember"
                />
                <span className="text-lg font-display font-bold text-chalk w-12 text-right">
                  {weeklyHours}h
                </span>
              </div>
              <p className="text-[0.65rem] text-[#666] mt-1">
                {weeklyHours <= 3
                  ? "Focused, efficient sessions"
                  : weeklyHours <= 6
                    ? "Good balance of volume and intensity"
                    : weeklyHours <= 10
                      ? "Solid training block"
                      : "High volume — make sure recovery is dialed"}
              </p>
            </div>
            <div>
              <label className="text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-[#888] block mb-2">
                Age range
              </label>
              <div className="flex flex-wrap gap-2">
                {AGE_BRACKETS.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => setAgeBracket(a.id)}
                    className={`rounded border px-3 py-1.5 text-[0.75rem] font-semibold transition ${ageBracket === a.id ? "border-ember bg-[#1a0f09] text-ember" : "border-[#2a2a2a] bg-[#111] text-[#888] hover:border-[#444]"}`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-[#888] block mb-2">
                Experience level
              </label>
              <div className="grid grid-cols-2 gap-2">
                {EXP_LEVELS.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => setExperienceLevel(e.id)}
                    className={`text-left border rounded px-3 py-2 transition ${experienceLevel === e.id ? "border-ember bg-[#1a0f09]" : "border-[#1e1e1e] bg-[#111] hover:border-[#333]"}`}
                  >
                    <p
                      className={`text-[0.78rem] font-bold ${experienceLevel === e.id ? "text-ember" : "text-chalk"}`}
                    >
                      {e.label}
                    </p>
                    <p className="text-[0.62rem] text-[#888]">{e.desc}</p>
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasPowerMeter}
                  onChange={(e) => setHasPowerMeter(e.target.checked)}
                  className="accent-ember"
                />
                <span className="text-[0.78rem] text-chalk">Power meter</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasTrainer}
                  onChange={(e) => setHasTrainer(e.target.checked)}
                  className="accent-ember"
                />
                <span className="text-[0.78rem] text-chalk">
                  Indoor trainer
                </span>
              </label>
            </div>
          </div>
          <div className="flex gap-3 mt-6">
            <button
              onClick={() => setStep(1)}
              className="rounded border border-[#2a2a2a] bg-[#111] px-5 py-3 text-sm font-semibold text-[#888] transition hover:text-chalk"
            >
              ← Back
            </button>
            <button
              onClick={() => setStep(3)}
              className="flex-1 rounded bg-ember px-6 py-3 text-sm font-bold text-chalk transition hover:brightness-110"
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="cadiv-fade-up">
          <div className="text-center mb-6">
            <h2 className="font-display text-xl font-bold text-chalk">
              Ready to Build Your Plan
            </h2>
            <p className="text-[0.82rem] text-[#999] mt-1">
              I'll use your riding history + these preferences.
            </p>
          </div>
          <div className="border border-[#1e1e1e] rounded bg-[#111] p-5 space-y-3">
            {[
              [
                "Coach Style",
                `${PERSONALITIES.find((p) => p.id === personality)?.emoji} ${PERSONALITIES.find((p) => p.id === personality)?.label}`,
              ],
              ["Goal", GOALS.find((g) => g.id === primaryGoal)?.label],
              ...(goalDescription ? [["Details", goalDescription]] : []),
              ["Weekly Hours", `${weeklyHours}h`],
              ["Age", AGE_BRACKETS.find((a) => a.id === ageBracket)?.label],
              [
                "Experience",
                EXP_LEVELS.find((e) => e.id === experienceLevel)?.label,
              ],
              [
                "Equipment",
                [hasPowerMeter && "Power Meter", hasTrainer && "Trainer"]
                  .filter(Boolean)
                  .join(", ") || "None specified",
              ],
            ].map(([label, value]) => (
              <div key={label as string} className="flex justify-between">
                <span className="text-[0.72rem] text-[#888]">{label}</span>
                <span className="text-[0.78rem] font-bold text-chalk max-w-[220px] text-right">
                  {value}
                </span>
              </div>
            ))}
          </div>
          <div className="flex gap-3 mt-6">
            <button
              onClick={() => setStep(2)}
              className="rounded border border-[#2a2a2a] bg-[#111] px-5 py-3 text-sm font-semibold text-[#888] transition hover:text-chalk"
            >
              ← Back
            </button>
            <button
              onClick={handleFinish}
              disabled={saving}
              className="flex-1 rounded bg-ember px-6 py-3 text-sm font-bold text-chalk transition hover:brightness-110 disabled:opacity-50"
            >
              {saving ? "Building your plan..." : "🚀 Let's Go"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// MAIN PAGE
// ═══════════════════════════════════════════════════════════════

export default function CoachingPage() {
  const [data, setData] = useState<CoachDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [motivating, setMotivating] = useState(false);
  const [cooldownMsg, setCooldownMsg] = useState("");
  const [forecast, setForecast] = useState<ForecastReport | null>(null);
  const [nutritionSnap, setNutritionSnap] = useState<NutritionSnapshot | null>(
    null,
  );

  // Check if coaching is disabled in preferences
  const coachingDisabled =
    typeof window !== "undefined" &&
    (window as any).__cadivPrefs?.coachingEnabled === false;
  if (coachingDisabled) {
    return (
      <div className="cadiv-fade-up py-24 text-center">
        <p className="text-lg text-chalk font-display font-bold">
          Coaching is turned off
        </p>
        <p className="text-sm text-steel mt-2">
          You can re-enable coaching in your{" "}
          <a href="/app/settings" className="text-ember hover:underline">
            settings
          </a>
          .
        </p>
      </div>
    );
  }

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/coaching", { credentials: "include" });
      if (res.ok) {
        const d = await res.json();
        setData(d);
      }
    } catch (err) {
      console.error("Error loading coaching data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    // Fetch weather forecast
    fetch("/api/weather/forecast", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.forecast) setForecast(d.forecast);
      })
      .catch(() => {});
    // Fetch nutrition snapshot
    apiFetch<{ nutritionSnapshot?: NutritionSnapshot }>("/api/insights")
      .then((d) => {
        if (d?.nutritionSnapshot) setNutritionSnap(d.nutritionSnapshot);
      })
      .catch(() => {});
  }, [loadData]);

  const handleOnboardingComplete = async (
    profile: Partial<CoachingProfile>,
  ) => {
    setCreating(true);
    try {
      await fetch("/api/coaching/profile", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      await fetch("/api/coaching/plan", {
        method: "POST",
        credentials: "include",
      });
      await loadData();
    } catch (err) {
      console.error("Error completing onboarding:", err);
    } finally {
      setCreating(false);
    }
  };

  const handleCreatePlan = async () => {
    setCreating(true);
    try {
      await fetch("/api/coaching/plan", {
        method: "POST",
        credentials: "include",
      });
      await loadData();
    } catch (err) {
      console.error("Error creating plan:", err);
    } finally {
      setCreating(false);
    }
  };

  const handleSkipWorkout = async (id: string) => {
    try {
      await fetch(`/api/coaching/workouts/${id}/skip`, {
        method: "POST",
        credentials: "include",
      });
      await loadData();
    } catch (err) {
      console.error("Error skipping workout:", err);
    }
  };

  const handleMarkRead = async (id: string) => {
    try {
      await fetch(`/api/coaching/messages/${id}/read`, {
        method: "POST",
        credentials: "include",
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              recentMessages: prev.recentMessages.map((m) =>
                m.id === id ? { ...m, read: true } : m,
              ),
            }
          : prev,
      );
    } catch (err) {
      console.error("Error marking read:", err);
    }
  };

  const handleMotivation = async () => {
    setMotivating(true);
    setCooldownMsg("");
    try {
      const res = await fetch("/api/coaching/motivation", {
        method: "POST",
        credentials: "include",
      });
      if (res.status === 429) {
        const cd = await res.json();
        setCooldownMsg(
          `Easy tiger — wait ${cd.minutesLeft} more min${cd.minutesLeft > 1 ? "s" : ""} before asking again.`,
        );
        setTimeout(() => setCooldownMsg(""), 5000);
      } else {
        await loadData();
      }
    } catch (err) {
      console.error("Error getting motivation:", err);
    } finally {
      setMotivating(false);
    }
  };

  if (loading) {
    return (
      <div className="cadiv-fade-up">
        <div className="flex items-center justify-center py-24">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#2a2a2a] border-t-ember" />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="cadiv-fade-up py-24 text-center">
        <p className="text-sm text-steel">Failed to load coaching data</p>
      </div>
    );
  }

  const hasPlan = !!data.plan;
  const needsOnboarding = !data.hasProfile;
  const unreadCount = data.recentMessages.filter((m) => !m.read).length;
  const personalityInfo = PERSONALITIES.find(
    (p) => p.id === data.coachingProfile.personality,
  );

  return (
    <div className="cadiv-fade-up">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-chalk">Coach</h1>
          <p className="text-[0.78rem] text-steel mt-0.5">
            {hasPlan && personalityInfo
              ? `${personalityInfo.emoji} ${personalityInfo.label} · ${GOALS.find((g) => g.id === data.coachingProfile.primaryGoal)?.label || "Training"}`
              : "Your personal cycling coach — powered by training science"}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {cooldownMsg && (
            <span className="text-[0.68rem] text-[#ff6b6b] animate-pulse">
              {cooldownMsg}
            </span>
          )}
          {hasPlan && data.hasProfile && (
            <button
              onClick={handleMotivation}
              disabled={motivating}
              className="rounded border border-[#2a2a2a] bg-[#111] px-4 py-2 text-[0.72rem] font-bold uppercase tracking-[0.1em] text-[#ff6b6b] transition hover:border-[#ff6b6b44] hover:bg-[#1a0a0a] disabled:opacity-50"
            >
              {motivating ? "..." : "🔥 Kick My Ass"}
            </button>
          )}
          {unreadCount > 0 && (
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ember text-[0.6rem] font-bold text-chalk">
              {unreadCount}
            </span>
          )}
        </div>
      </div>

      {needsOnboarding || !hasPlan ? (
        <OnboardingFlow
          onComplete={handleOnboardingComplete}
          saving={creating}
        />
      ) : (
        <div className="flex flex-col md:grid md:grid-cols-[1fr_340px] md:gap-6 md:items-start">
          {/* LEFT — Main content */}
          <div className="space-y-4">
            <CoachStatusHero status={data.coachStatus} plan={data.plan} />
            <TodayWorkout
              workout={data.todayWorkout}
              upcomingWorkouts={data.upcomingWorkouts}
              onSkip={handleSkipWorkout}
            />
            <WeekProgressCard progress={data.weekProgress} />
            <CoachMessages
              messages={data.recentMessages}
              onMarkRead={handleMarkRead}
            />

            {/* Weather Forecast */}
            {forecast && (
              <div className="border border-[#1e1e1e] rounded bg-[#111] overflow-hidden">
                <div className="flex items-center gap-2 px-4 py-3 border-b border-[#1a1a1a]">
                  <span className="w-4 h-4 text-[#f59e0b]">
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
                  <h3 className="font-display text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-[#777]">
                    Ride or Not?
                  </h3>
                </div>
                <div className="p-3">
                  <ForecastPanel
                    days={forecast.days}
                    advice={forecast.rideAdvice}
                  />
                </div>
              </div>
            )}
          </div>

          {/* RIGHT — Sidebar */}
          <div className="space-y-4 mt-4 md:mt-0 md:sticky md:top-6">
            <StreakBadge streak={data.streak} />
            {nutritionSnap && <NutritionFuelCard ns={nutritionSnap} />}
            {data.plan && <PlanSummaryCard plan={data.plan} />}
            <UpcomingWorkouts workouts={data.upcomingWorkouts} />
            <GoalsSection goals={data.goals} />
            {hasPlan && (
              <button
                onClick={handleCreatePlan}
                disabled={creating}
                className="w-full rounded border border-[#2a2a2a] bg-[#111] px-4 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-[#888] transition hover:border-[#404040] hover:text-chalk disabled:opacity-50"
              >
                {creating ? "Generating..." : "Generate New Plan"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
