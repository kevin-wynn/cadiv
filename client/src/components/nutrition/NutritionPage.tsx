import { useEffect, useRef, useState } from "react";
import { apiDelete, apiFetch, apiPost } from "../../lib/api";
import type {
  DailySummary,
  FoodLogEntry,
  NormalizedFood,
  NutritionDashboard,
  NutritionGoal,
  WeeklyNutritionSummary,
} from "../../lib/types";

// ═══════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════

const MEALS = ["breakfast", "lunch", "dinner", "snack"] as const;
const MEAL_LABELS: Record<string, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};
const MEAL_ICONS: Record<string, string> = {
  breakfast: "☀️",
  lunch: "🌤",
  dinner: "🌙",
  snack: "🍎",
};

const GOAL_LABELS: Record<string, string> = {
  weight_loss: "Lose Weight",
  maintenance: "Maintain Weight",
  muscle_gain: "Build Muscle",
  performance: "Fuel Performance",
};

// ═══════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════

export default function NutritionPage() {
  const [data, setData] = useState<NutritionDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [dayData, setDayData] = useState<DailySummary | null>(null);
  const [showGoalSetup, setShowGoalSetup] = useState(false);
  const [showFoodSearch, setShowFoodSearch] = useState<string | null>(null); // meal name or null
  const [showManualEntry, setShowManualEntry] = useState<string | null>(null);

  const loadDashboard = async () => {
    try {
      const d = await apiFetch<NutritionDashboard>("/api/nutrition");
      setData(d);
      if (!d.goal) setShowGoalSetup(true);
    } catch (err) {
      console.error("Failed to load nutrition data:", err);
    } finally {
      setLoading(false);
    }
  };

  const loadDay = async (date: string) => {
    try {
      const d = await apiFetch<DailySummary>(`/api/nutrition/day/${date}`);
      setDayData(d);
    } catch (err) {
      console.error("Failed to load day:", err);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    loadDay(selectedDate);
  }, [selectedDate]);

  const refresh = () => {
    loadDashboard();
    loadDay(selectedDate);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-steel border-t-ember" />
      </div>
    );
  }

  if (showGoalSetup) {
    return (
      <GoalSetup
        existing={data?.goal ?? null}
        onComplete={() => {
          setShowGoalSetup(false);
          refresh();
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-chalk">
            Nutrition
          </h1>
          <p className="mt-1 text-sm text-steel">
            Track your food, fuel your training
          </p>
        </div>
        <div className="flex items-center gap-3">
          {data?.streakDays && data.streakDays > 0 ? (
            <span className="text-xs text-amber-400">
              🔥 {data.streakDays}-day streak
            </span>
          ) : null}
          <button
            onClick={() => setShowGoalSetup(true)}
            className="rounded-[3px] border border-[#2a2a2a] bg-[#171717] px-3 py-1.5 text-xs font-semibold text-steel transition hover:border-[#404040] hover:text-chalk"
          >
            {data?.goal ? "Edit Goal" : "Set Goal"}
          </button>
        </div>
      </div>

      {/* Calorie ring hero */}
      {data?.goal && dayData && <CalorieRingHero day={dayData} />}

      {/* Two-column layout */}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        {/* LEFT: Daily food log */}
        <div className="space-y-4">
          {/* Date picker */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                const d = new Date(selectedDate + "T12:00:00");
                d.setDate(d.getDate() - 1);
                setSelectedDate(d.toISOString().slice(0, 10));
              }}
              className="rounded-[3px] border border-[#2a2a2a] bg-[#131313] px-2 py-1 text-sm text-steel hover:text-chalk"
            >
              ←
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-[3px] border border-[#2a2a2a] bg-[#131313] px-3 py-1.5 text-sm text-chalk"
            />
            <button
              onClick={() => {
                const d = new Date(selectedDate + "T12:00:00");
                d.setDate(d.getDate() + 1);
                setSelectedDate(d.toISOString().slice(0, 10));
              }}
              className="rounded-[3px] border border-[#2a2a2a] bg-[#131313] px-2 py-1 text-sm text-steel hover:text-chalk"
            >
              →
            </button>
            {selectedDate !== new Date().toISOString().slice(0, 10) && (
              <button
                onClick={() =>
                  setSelectedDate(new Date().toISOString().slice(0, 10))
                }
                className="text-xs text-cyan-400 hover:text-cyan-300"
              >
                Today
              </button>
            )}
          </div>

          {/* Meal sections */}
          {MEALS.map((meal) => {
            const mealData = dayData?.meals.find((m) => m.meal === meal);
            return (
              <MealSection
                key={meal}
                meal={meal}
                entries={mealData?.entries ?? []}
                totals={mealData?.totals}
                onAddFood={() => setShowFoodSearch(meal)}
                onAddManual={() => setShowManualEntry(meal)}
                onDelete={(id) => handleDeleteEntry(id)}
              />
            );
          })}

          {/* Day totals */}
          {dayData && dayData.totals.calories > 0 && (
            <DayTotalsCard day={dayData} />
          )}
        </div>

        {/* RIGHT: Weekly stats sidebar */}
        <div className="space-y-4">
          {data?.weekSummary && (
            <WeeklyStatsPanel week={data.weekSummary} goal={data.goal} />
          )}
          {dayData && dayData.totals.calories > 0 && (
            <MacroBreakdown totals={dayData.totals} goal={data?.goal ?? null} />
          )}
        </div>
      </div>

      {/* Food search modal */}
      {showFoodSearch && (
        <FoodSearchModal
          meal={showFoodSearch}
          date={selectedDate}
          onClose={() => setShowFoodSearch(null)}
          onAdded={() => {
            setShowFoodSearch(null);
            refresh();
          }}
        />
      )}

      {/* Manual entry modal */}
      {showManualEntry && (
        <ManualEntryModal
          meal={showManualEntry}
          date={selectedDate}
          onClose={() => setShowManualEntry(null)}
          onAdded={() => {
            setShowManualEntry(null);
            refresh();
          }}
        />
      )}
    </div>
  );

  async function handleDeleteEntry(id: string) {
    try {
      await apiDelete(`/api/nutrition/log/${id}`);
      refresh();
    } catch (err) {
      console.error("Failed to delete entry:", err);
    }
  }
}

// ═══════════════════════════════════════════════════════════════
// CALORIE RING HERO
// ═══════════════════════════════════════════════════════════════

const MACRO_COLORS = { protein: "#60a5fa", carbs: "#f0a050", fat: "#f87171" };

function CalorieRingHero({ day }: { day: DailySummary }) {
  const target = day.goal?.dailyCalorieTarget ?? 0;
  const consumed = day.totals.calories;
  const burned = day.caloriesBurned;
  const remaining = target - consumed + burned;
  const pct = target > 0 ? Math.min(consumed / target, 1) : 0;
  const isOver = remaining < 0;
  const ringColor = pct > 0.95 ? "#ff6b6b" : pct > 0.8 ? "#f0a050" : "#4ade80";

  const RING_R = 64;
  const RING_STROKE = 8;
  const RING_CIRC = 2 * Math.PI * RING_R;
  const SVG_SIZE = (RING_R + RING_STROKE + 4) * 2;

  // Burn overlay ring (inner, slightly smaller)
  const BURN_R = RING_R - 12;
  const BURN_CIRC = 2 * Math.PI * BURN_R;
  const burnPct = target > 0 ? Math.min(burned / target, 1) : 0;

  const macros = [
    {
      label: "Protein",
      val: day.totals.protein,
      max: day.goal?.proteinGrams ?? 0,
      color: MACRO_COLORS.protein,
    },
    {
      label: "Carbs",
      val: day.totals.carbs,
      max: day.goal?.carbGrams ?? 0,
      color: MACRO_COLORS.carbs,
    },
    {
      label: "Fat",
      val: day.totals.fat,
      max: day.goal?.fatGrams ?? 0,
      color: MACRO_COLORS.fat,
    },
  ];

  return (
    <div className="rounded-[4px] border border-[#1e1e1e] bg-gradient-to-br from-[#111] to-[#0e0e0e] p-5">
      <div className="flex flex-col md:flex-row md:items-center gap-6">
        {/* Left: SVG Ring */}
        <div
          className="relative shrink-0 self-center"
          style={{ width: SVG_SIZE, height: SVG_SIZE }}
        >
          <svg width={SVG_SIZE} height={SVG_SIZE}>
            {/* Background ring */}
            <circle
              cx={SVG_SIZE / 2}
              cy={SVG_SIZE / 2}
              r={RING_R}
              stroke="#1a1a1a"
              strokeWidth={RING_STROKE}
              fill="none"
            />
            {/* Eaten arc */}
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
            {/* Burn inner ring */}
            {burned > 0 && (
              <>
                <circle
                  cx={SVG_SIZE / 2}
                  cy={SVG_SIZE / 2}
                  r={BURN_R}
                  stroke="#1a1a1a"
                  strokeWidth={4}
                  fill="none"
                />
                <circle
                  cx={SVG_SIZE / 2}
                  cy={SVG_SIZE / 2}
                  r={BURN_R}
                  stroke="#22d3ee"
                  strokeWidth={4}
                  fill="none"
                  strokeDasharray={`${BURN_CIRC}`}
                  strokeDashoffset={BURN_CIRC * (1 - burnPct)}
                  strokeLinecap="round"
                  transform={`rotate(-90 ${SVG_SIZE / 2} ${SVG_SIZE / 2})`}
                  opacity={0.6}
                  style={{ transition: "stroke-dashoffset 0.8s ease" }}
                />
              </>
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display text-2xl font-bold text-chalk">
              {consumed.toLocaleString()}
            </span>
            <span className="text-[0.6rem] font-semibold uppercase tracking-wider text-steel">
              eaten
            </span>
          </div>
        </div>

        {/* Center: Balance grid */}
        <div className="flex-1 min-w-0">
          <div className="grid grid-cols-3 gap-3 mb-4">
            <div className="rounded-[3px] border border-[#1a1a1a] bg-[#0e0e0e] p-3 text-center">
              <div className="font-display text-lg font-bold text-chalk">
                {target.toLocaleString()}
              </div>
              <div className="text-[0.55rem] font-semibold uppercase tracking-wider text-steel">
                Target
              </div>
            </div>
            <div className="rounded-[3px] border border-[#1a1a1a] bg-[#0e0e0e] p-3 text-center">
              <div className="font-display text-lg font-bold text-cyan-400">
                {burned.toLocaleString()}
              </div>
              <div className="text-[0.55rem] font-semibold uppercase tracking-wider text-steel">
                Burned
              </div>
            </div>
            <div className="rounded-[3px] border border-[#1a1a1a] bg-[#0e0e0e] p-3 text-center">
              <div
                className={`font-display text-lg font-bold ${isOver ? "text-red-400" : "text-emerald-400"}`}
              >
                {Math.abs(remaining).toLocaleString()}
              </div>
              <div className="text-[0.55rem] font-semibold uppercase tracking-wider text-steel">
                {isOver ? "Over" : "Remaining"}
              </div>
            </div>
          </div>

          {/* Macro progress bars */}
          {day.goal && (day.goal.proteinGrams ?? 0) > 0 && (
            <div className="space-y-2.5">
              {macros.map((m) => {
                const mPct =
                  m.max > 0 ? Math.min((m.val / m.max) * 100, 100) : 0;
                return (
                  <div key={m.label}>
                    <div className="mb-1 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="inline-block h-2 w-2 rounded-full"
                          style={{ background: m.color }}
                        />
                        <span className="text-xs font-semibold text-chalk">
                          {m.label}
                        </span>
                      </div>
                      <span className="text-xs text-steel">
                        {Math.round(m.val)}g{m.max > 0 ? ` / ${m.max}g` : ""}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1a1a1a]">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${mPct}%`, background: m.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// MEAL SECTION
// ═══════════════════════════════════════════════════════════════

const MEAL_BORDER_COLORS: Record<string, string> = {
  breakfast: "#f0a050",
  lunch: "#4ade80",
  dinner: "#6366f1",
  snack: "#f87171",
};

function MealSection({
  meal,
  entries,
  totals,
  onAddFood,
  onAddManual,
  onDelete,
}: {
  meal: string;
  entries: FoodLogEntry[];
  totals?: { calories: number; protein: number; carbs: number; fat: number };
  onAddFood: () => void;
  onAddManual: () => void;
  onDelete: (id: string) => void;
}) {
  const borderColor = MEAL_BORDER_COLORS[meal] || "#555";

  return (
    <div
      className="rounded-[4px] border border-[#1e1e1e] bg-[#131313] overflow-hidden"
      style={{ borderLeftWidth: 3, borderLeftColor: borderColor }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#1a1a1a]">
        <div className="flex items-center gap-3">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-full text-sm"
            style={{
              background: borderColor + "18",
              border: `1px solid ${borderColor}33`,
            }}
          >
            {MEAL_ICONS[meal]}
          </div>
          <div>
            <span className="text-sm font-semibold text-chalk">
              {MEAL_LABELS[meal]}
            </span>
            {totals && totals.calories > 0 && (
              <span className="ml-2 text-xs text-steel">
                {totals.calories} kcal
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onAddFood}
            className="rounded-[3px] px-3 py-1.5 text-xs font-semibold transition"
            style={{
              background: borderColor + "15",
              color: borderColor,
              border: `1px solid ${borderColor}30`,
            }}
          >
            🔍 Search
          </button>
          <button
            onClick={onAddManual}
            className="rounded-[3px] border border-[#2a2a2a] px-3 py-1.5 text-xs text-steel transition hover:text-chalk hover:border-[#404040]"
          >
            ✏️ Manual
          </button>
        </div>
      </div>

      {/* Entries */}
      {entries.length > 0 ? (
        <div className="divide-y divide-[#1a1a1a]">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center gap-3 px-4 py-3 group"
            >
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-chalk">
                  {entry.name}
                </div>
                <div className="text-[0.68rem] text-steel mt-0.5">
                  {entry.servingSize}
                  {entry.servingUnit}
                  {entry.brand ? ` · ${entry.brand}` : ""}
                </div>
              </div>
              {/* Macro pills */}
              <div className="hidden sm:flex items-center gap-1.5">
                {entry.protein != null && (
                  <span
                    className="rounded-full px-2 py-0.5 text-[0.6rem] font-semibold"
                    style={{ background: "#60a5fa15", color: "#60a5fa" }}
                  >
                    P {Math.round(entry.protein)}
                  </span>
                )}
                {entry.carbs != null && (
                  <span
                    className="rounded-full px-2 py-0.5 text-[0.6rem] font-semibold"
                    style={{ background: "#f0a05015", color: "#f0a050" }}
                  >
                    C {Math.round(entry.carbs)}
                  </span>
                )}
                {entry.fat != null && (
                  <span
                    className="rounded-full px-2 py-0.5 text-[0.6rem] font-semibold"
                    style={{ background: "#f8717115", color: "#f87171" }}
                  >
                    F {Math.round(entry.fat)}
                  </span>
                )}
              </div>
              {/* Calorie badge */}
              <div className="text-right shrink-0">
                <span className="font-display text-sm font-bold text-chalk">
                  {Math.round(entry.calories)}
                </span>
                <span className="ml-0.5 text-[0.55rem] text-steel">kcal</span>
              </div>
              <button
                onClick={() => onDelete(entry.id)}
                className="text-xs text-[#333] transition hover:text-red-400 opacity-0 group-hover:opacity-100"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="px-4 py-5 text-center">
          <p className="text-xs text-[#444]">No foods logged</p>
          <button
            onClick={onAddFood}
            className="mt-2 text-xs font-semibold transition hover:brightness-110"
            style={{ color: borderColor }}
          >
            + Add your first food
          </button>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// DAY TOTALS CARD
// ═══════════════════════════════════════════════════════════════

function DayTotalsCard({ day }: { day: DailySummary }) {
  const t = day.totals;
  return (
    <div className="rounded-[3px] border border-[#1e1e1e] bg-[#131313] p-4">
      <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-steel">
        Day Totals
      </div>
      <div className="grid grid-cols-4 gap-3 text-center sm:grid-cols-8">
        {[
          { label: "Calories", val: t.calories, unit: "kcal" },
          { label: "Protein", val: t.protein, unit: "g" },
          { label: "Carbs", val: t.carbs, unit: "g" },
          { label: "Fat", val: t.fat, unit: "g" },
          { label: "Fiber", val: t.fiber, unit: "g" },
          { label: "Sugar", val: t.sugar, unit: "g" },
          { label: "Sodium", val: t.sodium, unit: "mg" },
          { label: "Sat Fat", val: t.saturatedFat, unit: "g" },
        ].map((m) => (
          <div key={m.label}>
            <div className="text-sm font-semibold text-chalk">
              {m.val}
              <span className="text-[10px] text-steel"> {m.unit}</span>
            </div>
            <div className="text-[10px] text-steel">{m.label}</div>
          </div>
        ))}
      </div>
      {day.caloriesBurned > 0 && (
        <div className="mt-3 flex items-center justify-between border-t border-[#1e1e1e] pt-3">
          <span className="text-xs text-steel">Training burned</span>
          <span className="text-sm font-semibold text-cyan-400">
            {day.caloriesBurned.toLocaleString()} kcal
          </span>
        </div>
      )}
      {day.goalDelta !== null && (
        <div className="mt-1 flex items-center justify-between">
          <span className="text-xs text-steel">vs Goal</span>
          <span
            className={`text-sm font-semibold ${day.goalDelta > 0 ? "text-red-400" : "text-emerald-400"}`}
          >
            {day.goalDelta > 0 ? "+" : ""}
            {day.goalDelta.toLocaleString()} kcal
          </span>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// MACRO BREAKDOWN
// ═══════════════════════════════════════════════════════════════

function MacroBreakdown({
  totals,
  goal,
}: {
  totals: { calories: number; protein: number; carbs: number; fat: number };
  goal: NutritionGoal | null;
}) {
  const macros = [
    {
      label: "Protein",
      val: totals.protein,
      target: goal?.proteinGrams,
      color: MACRO_COLORS.protein,
    },
    {
      label: "Carbs",
      val: totals.carbs,
      target: goal?.carbGrams,
      color: MACRO_COLORS.carbs,
    },
    {
      label: "Fat",
      val: totals.fat,
      target: goal?.fatGrams,
      color: MACRO_COLORS.fat,
    },
  ];

  // Macro distribution strip
  const totalG = totals.protein + totals.carbs + totals.fat;
  const protPct = totalG > 0 ? (totals.protein / totalG) * 100 : 33;
  const carbPct = totalG > 0 ? (totals.carbs / totalG) * 100 : 33;
  const fatPct = totalG > 0 ? (totals.fat / totalG) * 100 : 34;

  return (
    <div className="rounded-[4px] border border-[#1e1e1e] bg-[#131313] p-4">
      <div className="mb-3 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-steel">
        Macros Today
      </div>

      {/* Distribution strip */}
      {totals.calories > 0 && (
        <div className="flex h-2 w-full overflow-hidden rounded-full mb-4">
          <div
            style={{ width: `${protPct}%`, background: MACRO_COLORS.protein }}
          />
          <div
            style={{ width: `${carbPct}%`, background: MACRO_COLORS.carbs }}
          />
          <div style={{ width: `${fatPct}%`, background: MACRO_COLORS.fat }} />
        </div>
      )}

      <div className="space-y-3">
        {macros.map((m) => {
          const pct =
            m.target && m.target > 0
              ? Math.min((m.val / m.target) * 100, 100)
              : 0;
          return (
            <div key={m.label}>
              <div className="mb-1 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ background: m.color }}
                  />
                  <span className="text-xs font-semibold text-chalk">
                    {m.label}
                  </span>
                </div>
                <span className="text-xs text-steel">
                  {Math.round(m.val)}g{m.target ? ` / ${m.target}g` : ""}
                </span>
              </div>
              {m.target ? (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1a1a1a]">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${pct}%`, background: m.color }}
                  />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Calorie split percentages */}
      {totals.calories > 0 && (
        <div className="mt-4 border-t border-[#1a1a1a] pt-3">
          <div className="text-[0.55rem] font-semibold uppercase tracking-wider text-steel mb-1.5">
            Calorie split
          </div>
          <div className="flex gap-3 text-xs font-semibold">
            <span style={{ color: MACRO_COLORS.protein }}>
              P {Math.round(((totals.protein * 4) / totals.calories) * 100)}%
            </span>
            <span style={{ color: MACRO_COLORS.carbs }}>
              C {Math.round(((totals.carbs * 4) / totals.calories) * 100)}%
            </span>
            <span style={{ color: MACRO_COLORS.fat }}>
              F {Math.round(((totals.fat * 9) / totals.calories) * 100)}%
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// WEEKLY STATS PANEL
// ═══════════════════════════════════════════════════════════════

function WeeklyStatsPanel({
  week,
  goal,
}: {
  week: WeeklyNutritionSummary;
  goal: NutritionGoal | null;
}) {
  const dayLabels = ["M", "T", "W", "T", "F", "S", "S"];
  const maxCal = Math.max(...week.days.map((d) => d.calories), 1);

  return (
    <div className="rounded-[3px] border border-[#1e1e1e] bg-[#131313] p-4">
      <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-steel">
        This Week
      </div>

      {/* Daily bars */}
      <div className="mb-4 flex items-end gap-1">
        {week.days.map((d, i) => {
          const h =
            d.calories > 0 ? Math.max((d.calories / maxCal) * 48, 4) : 2;
          const overTarget = goal && d.calories > goal.dailyCalorieTarget * 1.1;
          return (
            <div
              key={d.date}
              className="flex flex-1 flex-col items-center gap-1"
            >
              <div
                className={`w-full rounded-sm ${d.logged ? (overTarget ? "bg-red-500/70" : "bg-emerald-500/70") : "bg-[#1e1e1e]"}`}
                style={{ height: `${h}px` }}
                title={`${d.date}: ${d.calories} kcal`}
              />
              <span className="text-[9px] text-steel">{dayLabels[i]}</span>
            </div>
          );
        })}
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-3">
        <StatCell
          label="Avg Calories"
          value={`${week.avgCalories}`}
          unit="kcal"
        />
        <StatCell label="Avg Protein" value={`${week.avgProtein}`} unit="g" />
        <StatCell label="Days Logged" value={`${week.daysLogged}/7`} />
        <StatCell label="Compliance" value={`${week.compliancePct}%`} />
        <StatCell
          label="Total Burned"
          value={`${week.totalCaloriesBurned.toLocaleString()}`}
          unit="kcal"
        />
        {week.goalAdherence !== null && (
          <StatCell label="Goal Adherence" value={`${week.goalAdherence}%`} />
        )}
      </div>

      {/* Net calories */}
      <div className="mt-3 border-t border-[#1e1e1e] pt-3">
        <div className="flex items-center justify-between">
          <span className="text-xs text-steel">Net Weekly</span>
          <span
            className={`text-sm font-bold ${week.netWeeklyCalories > 0 ? "text-chalk" : "text-emerald-400"}`}
          >
            {week.netWeeklyCalories > 0 ? "+" : ""}
            {week.netWeeklyCalories.toLocaleString()} kcal
          </span>
        </div>
      </div>
    </div>
  );
}

function StatCell({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit?: string;
}) {
  return (
    <div>
      <div className="text-sm font-semibold text-chalk">
        {value}
        {unit && <span className="text-[10px] text-steel"> {unit}</span>}
      </div>
      <div className="text-[10px] text-steel">{label}</div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// GOAL SETUP (multi-step wizard)
// ═══════════════════════════════════════════════════════════════

const ACTIVITY_LEVELS = [
  { key: "sedentary", label: "Sedentary", desc: "Desk job, little exercise" },
  { key: "light", label: "Light", desc: "Light exercise 1-3 days/week" },
  { key: "moderate", label: "Moderate", desc: "Exercise 3-5 days/week" },
  { key: "active", label: "Active", desc: "Hard exercise 6-7 days/week" },
  {
    key: "very_active",
    label: "Very Active",
    desc: "Intense training + physical job",
  },
];

const UNIT_SYSTEMS = ["metric", "imperial"] as const;

function GoalSetup({
  existing,
  onComplete,
}: {
  existing: NutritionGoal | null;
  onComplete: () => void;
}) {
  const [step, setStep] = useState(0);
  const [units, setUnits] = useState<"metric" | "imperial">("imperial");

  // Body metrics
  const [weightKg, setWeightKg] = useState(existing?.weightKg ?? 0);
  const [heightCm, setHeightCm] = useState(existing?.heightCm ?? 0);
  const [age, setAge] = useState(existing?.age ?? 0);
  const [sex, setSex] = useState(existing?.sex ?? "male");

  // Imperial helpers
  const [weightLbs, setWeightLbs] = useState(
    existing?.weightKg ? Math.round(existing.weightKg * 2.205) : 0,
  );
  const [heightFt, setHeightFt] = useState(
    existing?.heightCm ? Math.floor(existing.heightCm / 30.48) : 0,
  );
  const [heightIn, setHeightIn] = useState(
    existing?.heightCm ? Math.round((existing.heightCm / 2.54) % 12) : 0,
  );

  // Activity & goal
  const [activityLevel, setActivityLevel] = useState(
    existing?.activityLevel ?? "moderate",
  );
  const [goal, setGoal] = useState(existing?.goal ?? "maintenance");
  const [saving, setSaving] = useState(false);

  // Sync imperial → metric when imperial values change
  const syncMetrics = () => {
    if (units === "imperial") {
      setWeightKg(Math.round((weightLbs / 2.205) * 10) / 10);
      setHeightCm(Math.round(heightFt * 30.48 + heightIn * 2.54));
    }
  };

  const handleSave = async () => {
    syncMetrics();
    setSaving(true);
    const wKg =
      units === "imperial"
        ? Math.round((weightLbs / 2.205) * 10) / 10
        : weightKg;
    const hCm =
      units === "imperial"
        ? Math.round(heightFt * 30.48 + heightIn * 2.54)
        : heightCm;
    try {
      await apiPost("/api/nutrition/goal", {
        weightKg: wKg,
        heightCm: hCm,
        age,
        sex,
        activityLevel,
        goal,
        autoCalories: true,
      });
      onComplete();
    } catch (err) {
      console.error("Failed to save goal:", err);
    } finally {
      setSaving(false);
    }
  };

  const canAdvance = () => {
    switch (step) {
      case 0: {
        if (units === "imperial")
          return weightLbs > 0 && heightFt > 0 && age > 0;
        return weightKg > 0 && heightCm > 0 && age > 0;
      }
      case 1:
        return true;
      case 2:
        return true;
      default:
        return false;
    }
  };

  const steps = [
    // Step 0: Body metrics
    <div key="body" className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold text-chalk">About You</h2>
        <p className="mt-1 text-sm text-steel">
          We'll use this to calculate your daily calorie needs.
        </p>
      </div>

      {/* Unit toggle */}
      <div className="flex gap-2">
        {UNIT_SYSTEMS.map((u) => (
          <button
            key={u}
            onClick={() => setUnits(u)}
            className={`rounded-[3px] border px-3 py-1.5 text-xs font-semibold transition ${
              units === u
                ? "border-ember bg-ember/10 text-ember"
                : "border-[#2a2a2a] bg-[#131313] text-steel hover:text-chalk"
            }`}
          >
            {u === "metric" ? "Metric (kg/cm)" : "Imperial (lbs/ft)"}
          </button>
        ))}
      </div>

      {/* Sex */}
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-steel">
          Sex
        </label>
        <div className="flex gap-2">
          {["male", "female"].map((s) => (
            <button
              key={s}
              onClick={() => setSex(s)}
              className={`flex-1 rounded-[3px] border px-3 py-2.5 text-sm font-semibold capitalize transition ${
                sex === s
                  ? "border-ember bg-ember/10 text-ember"
                  : "border-[#2a2a2a] bg-[#131313] text-steel hover:text-chalk"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {/* Age */}
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-steel">
            Age
          </label>
          <input
            type="number"
            value={age || ""}
            onChange={(e) => setAge(parseInt(e.target.value) || 0)}
            placeholder="30"
            className="w-full rounded-[3px] border border-[#2a2a2a] bg-[#131313] px-3 py-2 text-sm text-chalk placeholder-[#444]"
          />
        </div>

        {/* Weight */}
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-steel">
            Weight ({units === "metric" ? "kg" : "lbs"})
          </label>
          {units === "metric" ? (
            <input
              type="number"
              value={weightKg || ""}
              onChange={(e) => setWeightKg(parseFloat(e.target.value) || 0)}
              placeholder="75"
              className="w-full rounded-[3px] border border-[#2a2a2a] bg-[#131313] px-3 py-2 text-sm text-chalk placeholder-[#444]"
            />
          ) : (
            <input
              type="number"
              value={weightLbs || ""}
              onChange={(e) => setWeightLbs(parseFloat(e.target.value) || 0)}
              placeholder="165"
              className="w-full rounded-[3px] border border-[#2a2a2a] bg-[#131313] px-3 py-2 text-sm text-chalk placeholder-[#444]"
            />
          )}
        </div>
      </div>

      {/* Height */}
      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-steel">
          Height {units === "metric" ? "(cm)" : ""}
        </label>
        {units === "metric" ? (
          <input
            type="number"
            value={heightCm || ""}
            onChange={(e) => setHeightCm(parseFloat(e.target.value) || 0)}
            placeholder="178"
            className="w-full rounded-[3px] border border-[#2a2a2a] bg-[#131313] px-3 py-2 text-sm text-chalk placeholder-[#444]"
          />
        ) : (
          <div className="flex gap-3">
            <div className="flex-1">
              <input
                type="number"
                value={heightFt || ""}
                onChange={(e) => setHeightFt(parseInt(e.target.value) || 0)}
                placeholder="5"
                className="w-full rounded-[3px] border border-[#2a2a2a] bg-[#131313] px-3 py-2 text-sm text-chalk placeholder-[#444]"
              />
              <span className="mt-1 block text-[10px] text-steel">feet</span>
            </div>
            <div className="flex-1">
              <input
                type="number"
                value={heightIn || ""}
                onChange={(e) => setHeightIn(parseInt(e.target.value) || 0)}
                placeholder="10"
                className="w-full rounded-[3px] border border-[#2a2a2a] bg-[#131313] px-3 py-2 text-sm text-chalk placeholder-[#444]"
              />
              <span className="mt-1 block text-[10px] text-steel">inches</span>
            </div>
          </div>
        )}
      </div>
    </div>,

    // Step 1: Activity level
    <div key="activity" className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold text-chalk">
          Activity Level
        </h2>
        <p className="mt-1 text-sm text-steel">
          Your baseline activity outside of cycling. We'll refine this
          automatically using your actual training data over time.
        </p>
      </div>
      <div className="space-y-2">
        {ACTIVITY_LEVELS.map((lvl) => (
          <button
            key={lvl.key}
            onClick={() => setActivityLevel(lvl.key)}
            className={`w-full rounded-[3px] border px-4 py-3 text-left transition ${
              activityLevel === lvl.key
                ? "border-ember bg-ember/10"
                : "border-[#2a2a2a] bg-[#131313] hover:border-[#404040]"
            }`}
          >
            <span
              className={`text-sm font-semibold ${activityLevel === lvl.key ? "text-ember" : "text-chalk"}`}
            >
              {lvl.label}
            </span>
            <span className="ml-2 text-xs text-steel">{lvl.desc}</span>
          </button>
        ))}
      </div>
    </div>,

    // Step 2: Goal
    <div key="goal" className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold text-chalk">Your Goal</h2>
        <p className="mt-1 text-sm text-steel">
          We'll calculate your daily calorie and macro targets based on your
          body metrics, activity level, and this goal.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {Object.entries(GOAL_LABELS).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setGoal(key)}
            className={`rounded-[3px] border px-3 py-3 text-left transition ${
              goal === key
                ? "border-ember bg-ember/10"
                : "border-[#2a2a2a] bg-[#131313] hover:border-[#404040]"
            }`}
          >
            <span
              className={`text-sm font-semibold ${goal === key ? "text-ember" : "text-chalk"}`}
            >
              {label}
            </span>
            <span className="mt-1 block text-[10px] text-steel">
              {key === "weight_loss"
                ? "~500 kcal deficit"
                : key === "muscle_gain"
                  ? "~300 kcal surplus"
                  : key === "performance"
                    ? "~200 kcal surplus"
                    : "Maintain current weight"}
            </span>
          </button>
        ))}
      </div>

      {/* Summary preview */}
      <div className="rounded-[3px] border border-[#1e1e1e] bg-[#0e0e0e] p-4">
        <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-steel">
          Your profile
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <span className="text-steel">Sex: </span>
            <span className="capitalize text-chalk">{sex}</span>
          </div>
          <div>
            <span className="text-steel">Age: </span>
            <span className="text-chalk">{age}</span>
          </div>
          <div>
            <span className="text-steel">Weight: </span>
            <span className="text-chalk">
              {units === "imperial" ? `${weightLbs} lbs` : `${weightKg} kg`}
            </span>
          </div>
          <div>
            <span className="text-steel">Height: </span>
            <span className="text-chalk">
              {units === "imperial"
                ? `${heightFt}'${heightIn}"`
                : `${heightCm} cm`}
            </span>
          </div>
          <div>
            <span className="text-steel">Activity: </span>
            <span className="capitalize text-chalk">
              {activityLevel.replace("_", " ")}
            </span>
          </div>
          <div>
            <span className="text-steel">Goal: </span>
            <span className="text-chalk">{GOAL_LABELS[goal]}</span>
          </div>
        </div>
        <p className="mt-3 text-[10px] text-steel">
          Calories, protein, carbs, and fat targets will be calculated
          automatically. As you train, we'll adjust your targets based on your
          actual activity data.
        </p>
      </div>
    </div>,
  ];

  return (
    <div className="mx-auto max-w-lg">
      {/* Step indicator */}
      <div className="mb-6 flex gap-2">
        {["About You", "Activity", "Goal"].map((label, i) => (
          <div key={label} className="flex-1">
            <div
              className={`mb-1 h-1 rounded-full ${i <= step ? "bg-ember" : "bg-[#1e1e1e]"}`}
            />
            <span
              className={`text-[10px] ${i <= step ? "text-chalk" : "text-[#444]"}`}
            >
              {label}
            </span>
          </div>
        ))}
      </div>

      {steps[step]}

      {/* Navigation */}
      <div className="mt-6 flex gap-3">
        {step > 0 && (
          <button
            onClick={() => setStep(step - 1)}
            className="rounded-[3px] border border-[#2a2a2a] px-4 py-2.5 text-sm text-steel hover:text-chalk"
          >
            Back
          </button>
        )}
        {existing && step === 0 && (
          <button
            onClick={onComplete}
            className="rounded-[3px] border border-[#2a2a2a] px-4 py-2.5 text-sm text-steel hover:text-chalk"
          >
            Cancel
          </button>
        )}
        {step < 2 ? (
          <button
            onClick={() => {
              syncMetrics();
              setStep(step + 1);
            }}
            disabled={!canAdvance()}
            className="flex-1 rounded-[3px] bg-ember px-4 py-2.5 text-sm font-bold text-white transition hover:bg-ember/90 disabled:opacity-40"
          >
            Continue
          </button>
        ) : (
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 rounded-[3px] bg-ember px-4 py-2.5 text-sm font-bold text-white transition hover:bg-ember/90 disabled:opacity-50"
          >
            {saving ? "Calculating…" : "Calculate & Save"}
          </button>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// FOOD SEARCH MODAL
// ═══════════════════════════════════════════════════════════════

function FoodSearchModal({
  meal,
  date,
  onClose,
  onAdded,
}: {
  meal: string;
  date: string;
  onClose: () => void;
  onAdded: () => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<NormalizedFood[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<NormalizedFood | null>(null);
  const [servingGrams, setServingGrams] = useState(100);
  const [adding, setAdding] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const doSearch = async () => {
    if (!query.trim()) return;
    setSearching(true);
    try {
      const res = await apiFetch<{ foods: NormalizedFood[]; total: number }>(
        `/api/nutrition/search?q=${encodeURIComponent(query)}`,
      );
      setResults(res.foods);
    } catch (err) {
      console.error("Search failed:", err);
    } finally {
      setSearching(false);
    }
  };

  const handleSelect = (food: NormalizedFood) => {
    setSelected(food);
    setServingGrams(food.servingSize);
  };

  const handleAdd = async () => {
    if (!selected) return;
    setAdding(true);
    const factor = servingGrams / 100;
    const n = selected.per100g;
    try {
      await apiPost("/api/nutrition/log", {
        date,
        meal,
        name: selected.name,
        brand: selected.brand || undefined,
        barcode: selected.offCode || undefined,
        offProductId: selected.offCode || undefined,
        servingSize: servingGrams,
        servingUnit: "g",
        calories: Math.round(n.calories * factor),
        protein: Math.round(n.protein * factor * 10) / 10,
        carbs: Math.round(n.carbs * factor * 10) / 10,
        fat: Math.round(n.fat * factor * 10) / 10,
        fiber: Math.round(n.fiber * factor * 10) / 10,
        sugar: Math.round(n.sugar * factor * 10) / 10,
        sodium: Math.round(n.sodium * factor),
        saturatedFat: Math.round(n.saturatedFat * factor * 10) / 10,
      });
      onAdded();
    } catch (err) {
      console.error("Failed to add food:", err);
    } finally {
      setAdding(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 pt-20"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-[3px] border border-[#2a2a2a] bg-graphite shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#1e1e1e] px-4 py-3">
          <span className="text-sm font-semibold text-chalk">
            Add to {MEAL_LABELS[meal]}
          </span>
          <button onClick={onClose} className="text-steel hover:text-chalk">
            ✕
          </button>
        </div>

        {!selected ? (
          <>
            {/* Search input */}
            <div className="flex gap-2 p-4">
              <input
                ref={inputRef}
                type="text"
                placeholder="Search foods…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && doSearch()}
                className="flex-1 rounded-[3px] border border-[#2a2a2a] bg-[#131313] px-3 py-2 text-sm text-chalk placeholder-[#555]"
              />
              <button
                onClick={doSearch}
                disabled={searching}
                className="rounded-[3px] bg-ember px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {searching ? "…" : "Search"}
              </button>
            </div>

            {/* Results */}
            <div className="max-h-[400px] overflow-y-auto p-2 space-y-2">
              {results.length > 0 ? (
                results.map((food) => {
                  const p = food.per100g;
                  const totalMacroG = p.protein + p.carbs + p.fat;
                  const protPct =
                    totalMacroG > 0 ? (p.protein / totalMacroG) * 100 : 33;
                  const carbPct =
                    totalMacroG > 0 ? (p.carbs / totalMacroG) * 100 : 33;
                  const fatPct =
                    totalMacroG > 0 ? (p.fat / totalMacroG) * 100 : 34;

                  return (
                    <button
                      key={food.offCode}
                      onClick={() => handleSelect(food)}
                      className="w-full rounded-[4px] border border-[#1e1e1e] bg-[#111] p-3 text-left transition hover:border-[#333] hover:bg-[#161616]"
                    >
                      <div className="flex items-start gap-3">
                        {food.imageUrl && (
                          <img
                            src={food.imageUrl}
                            alt=""
                            className="h-11 w-11 rounded-[3px] object-cover shrink-0 mt-0.5"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-chalk">
                            {food.name}
                          </div>
                          <div className="text-[0.68rem] text-steel mt-0.5">
                            {food.brand || "Generic"} · {food.servingLabel}
                          </div>
                        </div>
                        {/* Calorie highlight */}
                        <div className="shrink-0 text-right">
                          <span className="font-display text-base font-bold text-chalk">
                            {p.calories}
                          </span>
                          <span className="block text-[0.55rem] text-steel">
                            kcal / 100g
                          </span>
                        </div>
                      </div>

                      {/* Macro distribution strip */}
                      <div className="mt-2.5 flex h-1.5 w-full overflow-hidden rounded-full">
                        <div
                          style={{
                            width: `${protPct}%`,
                            background: "#60a5fa",
                          }}
                        />
                        <div
                          style={{
                            width: `${carbPct}%`,
                            background: "#f0a050",
                          }}
                        />
                        <div
                          style={{ width: `${fatPct}%`, background: "#f87171" }}
                        />
                      </div>

                      {/* Macro values + nutri-score */}
                      <div className="mt-2 flex items-center justify-between">
                        <div className="flex items-center gap-3 text-[0.62rem]">
                          <span style={{ color: "#60a5fa" }}>
                            P {Math.round(p.protein)}g
                          </span>
                          <span style={{ color: "#f0a050" }}>
                            C {Math.round(p.carbs)}g
                          </span>
                          <span style={{ color: "#f87171" }}>
                            F {Math.round(p.fat)}g
                          </span>
                        </div>
                        {food.nutriScore && (
                          <span
                            className={`rounded-sm px-1.5 py-0.5 text-[0.55rem] font-bold uppercase ${
                              food.nutriScore === "a"
                                ? "bg-emerald-900/50 text-emerald-400"
                                : food.nutriScore === "b"
                                  ? "bg-green-900/50 text-green-400"
                                  : food.nutriScore === "c"
                                    ? "bg-amber-900/50 text-amber-400"
                                    : "bg-red-900/50 text-red-400"
                            }`}
                          >
                            Nutri {food.nutriScore.toUpperCase()}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              ) : query && !searching ? (
                <div className="px-4 py-8 text-center text-xs text-steel">
                  No results found for "{query}"
                </div>
              ) : null}
            </div>
          </>
        ) : (
          /* Serving size + confirm */
          <div className="p-4 space-y-4">
            <div className="flex items-start gap-3">
              {selected.imageUrl && (
                <img
                  src={selected.imageUrl}
                  alt=""
                  className="h-12 w-12 rounded-[3px] object-cover shrink-0"
                />
              )}
              <div>
                <div className="text-sm font-semibold text-chalk">
                  {selected.name}
                </div>
                <div className="text-[0.68rem] text-steel mt-0.5">
                  {selected.brand || "Generic"} · {selected.servingLabel}
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[0.65rem] font-semibold uppercase tracking-wider text-steel">
                Serving size (grams)
              </label>
              <input
                type="number"
                value={servingGrams}
                onChange={(e) =>
                  setServingGrams(parseFloat(e.target.value) || 0)
                }
                className="w-full rounded-[3px] border border-[#2a2a2a] bg-[#0e0e0e] px-3 py-2.5 text-sm font-semibold text-chalk focus:border-ember focus:outline-none"
              />
            </div>

            {/* Preview nutrition - enhanced */}
            {(() => {
              const factor = servingGrams / 100;
              const cal = Math.round(selected.per100g.calories * factor);
              const prot =
                Math.round(selected.per100g.protein * factor * 10) / 10;
              const carb =
                Math.round(selected.per100g.carbs * factor * 10) / 10;
              const fatV = Math.round(selected.per100g.fat * factor * 10) / 10;
              const totalG = prot + carb + fatV;
              const pPct = totalG > 0 ? (prot / totalG) * 100 : 33;
              const cPct = totalG > 0 ? (carb / totalG) * 100 : 33;
              const fPct = totalG > 0 ? (fatV / totalG) * 100 : 34;

              return (
                <div className="rounded-[4px] border border-[#1e1e1e] bg-[#0e0e0e] p-4">
                  <div className="text-center mb-3">
                    <span className="font-display text-2xl font-bold text-chalk">
                      {cal}
                    </span>
                    <span className="ml-1 text-xs text-steel">kcal</span>
                  </div>
                  {/* Macro strip */}
                  <div className="flex h-2 w-full overflow-hidden rounded-full mb-3">
                    <div style={{ width: `${pPct}%`, background: "#60a5fa" }} />
                    <div style={{ width: `${cPct}%`, background: "#f0a050" }} />
                    <div style={{ width: `${fPct}%`, background: "#f87171" }} />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div>
                      <div
                        className="text-sm font-bold"
                        style={{ color: "#60a5fa" }}
                      >
                        {prot}g
                      </div>
                      <div className="text-[0.55rem] font-semibold uppercase tracking-wider text-steel">
                        Protein
                      </div>
                    </div>
                    <div>
                      <div
                        className="text-sm font-bold"
                        style={{ color: "#f0a050" }}
                      >
                        {carb}g
                      </div>
                      <div className="text-[0.55rem] font-semibold uppercase tracking-wider text-steel">
                        Carbs
                      </div>
                    </div>
                    <div>
                      <div
                        className="text-sm font-bold"
                        style={{ color: "#f87171" }}
                      >
                        {fatV}g
                      </div>
                      <div className="text-[0.55rem] font-semibold uppercase tracking-wider text-steel">
                        Fat
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="flex gap-2">
              <button
                onClick={() => setSelected(null)}
                className="rounded-[3px] border border-[#2a2a2a] px-4 py-2.5 text-sm text-steel hover:text-chalk transition"
              >
                ← Back
              </button>
              <button
                onClick={handleAdd}
                disabled={adding}
                className="flex-1 rounded-[3px] bg-ember px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-50"
              >
                {adding ? "Adding…" : "Add Food"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// MANUAL ENTRY MODAL
// ═══════════════════════════════════════════════════════════════

function ManualEntryModal({
  meal,
  date,
  onClose,
  onAdded,
}: {
  meal: string;
  date: string;
  onClose: () => void;
  onAdded: () => void;
}) {
  const [name, setName] = useState("");
  const [calories, setCalories] = useState(0);
  const [protein, setProtein] = useState(0);
  const [carbs, setCarbs] = useState(0);
  const [fat, setFat] = useState(0);
  const [servingSize, setServingSize] = useState(100);
  const [adding, setAdding] = useState(false);

  const handleAdd = async () => {
    if (!name.trim() || !calories) return;
    setAdding(true);
    try {
      await apiPost("/api/nutrition/log", {
        date,
        meal,
        name,
        servingSize,
        servingUnit: "g",
        calories,
        protein: protein || undefined,
        carbs: carbs || undefined,
        fat: fat || undefined,
        isManual: true,
      });
      onAdded();
    } catch (err) {
      console.error("Failed to add food:", err);
    } finally {
      setAdding(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 pt-20"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[3px] border border-[#2a2a2a] bg-graphite p-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <span className="text-sm font-semibold text-chalk">
            Manual Entry — {MEAL_LABELS[meal]}
          </span>
          <button onClick={onClose} className="text-steel hover:text-chalk">
            ✕
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-steel">Food name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Chicken breast"
              className="w-full rounded-[3px] border border-[#2a2a2a] bg-[#131313] px-3 py-2 text-sm text-chalk placeholder-[#555]"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-steel">
                Serving (g)
              </label>
              <input
                type="number"
                value={servingSize}
                onChange={(e) =>
                  setServingSize(parseFloat(e.target.value) || 0)
                }
                className="w-full rounded-[3px] border border-[#2a2a2a] bg-[#131313] px-3 py-2 text-sm text-chalk"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-steel">
                Calories (kcal)
              </label>
              <input
                type="number"
                value={calories}
                onChange={(e) => setCalories(parseInt(e.target.value) || 0)}
                className="w-full rounded-[3px] border border-[#2a2a2a] bg-[#131313] px-3 py-2 text-sm text-chalk"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-[10px] text-steel">
                Protein (g)
              </label>
              <input
                type="number"
                value={protein}
                onChange={(e) => setProtein(parseFloat(e.target.value) || 0)}
                className="w-full rounded-[3px] border border-[#2a2a2a] bg-[#131313] px-3 py-2 text-sm text-chalk"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-steel">
                Carbs (g)
              </label>
              <input
                type="number"
                value={carbs}
                onChange={(e) => setCarbs(parseFloat(e.target.value) || 0)}
                className="w-full rounded-[3px] border border-[#2a2a2a] bg-[#131313] px-3 py-2 text-sm text-chalk"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-steel">
                Fat (g)
              </label>
              <input
                type="number"
                value={fat}
                onChange={(e) => setFat(parseFloat(e.target.value) || 0)}
                className="w-full rounded-[3px] border border-[#2a2a2a] bg-[#131313] px-3 py-2 text-sm text-chalk"
              />
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              onClick={onClose}
              className="rounded-[3px] border border-[#2a2a2a] px-4 py-2 text-sm text-steel hover:text-chalk"
            >
              Cancel
            </button>
            <button
              onClick={handleAdd}
              disabled={adding || !name.trim() || !calories}
              className="flex-1 rounded-[3px] bg-ember px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
            >
              {adding ? "Adding…" : "Add Food"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
