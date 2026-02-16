import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { FadeIn, Stagger } from "../../src/components/ui/AnimatedView";
import { PulsingDot } from "../../src/components/ui/PulsingDot";
import { ScoreRing } from "../../src/components/ui/ScoreRing";
import { SectionHeader } from "../../src/components/ui/SectionHeader";
import { ShimmerList } from "../../src/components/ui/Shimmer";
import { apiFetch } from "../../src/lib/api";
import {
  fmtDistance,
  fmtDistanceUnit,
  fmtElevation,
  fmtElevationUnit,
  fmtStatDuration,
} from "../../src/lib/format";
import { colors, fonts, radius, spacing } from "../../src/lib/theme";

interface NutritionSnapshot {
  goal: {
    dailyCalorieTarget: number;
    proteinGrams: number | null;
    carbGrams: number | null;
    fatGrams: number | null;
    goalType: string;
    computedTdee: number | null;
    autoCalories: boolean;
  };
  today: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    caloriesBurned: number;
    netCalories: number;
    goalDelta: number | null;
    mealsLogged: number;
  };
  week: {
    avgCalories: number;
    avgProtein: number;
    totalCaloriesBurned: number;
    totalCaloriesConsumed: number;
    netWeeklyCalories: number;
    daysLogged: number;
    compliancePct: number;
    goalAdherence: number | null;
  };
}

interface InsightsData {
  fitnessScore: number;
  fatigueScore: number;
  formScore: number;
  estimatedFtp: number | null;
  recoveryStatus: string;
  fitnessTrend: string;
  consistencyScore: number;
  avgRideDurationMin: number;
  bestRecentPower: number | null;
  longestRecentRideMiles: number;
  avgHrEfficiency: number | null;
  weeklyLoadRampPct: number | null;
  nutritionSnapshot?: NutritionSnapshot | null;
  zoneDistribution?: {
    recovery: number;
    endurance: number;
    tempo: number;
    threshold: number;
    vo2max: number;
    totalClassified: number;
  };
  insights: {
    title: string;
    body: string;
    priority: string;
    category: string;
    metric?: string;
  }[];
  recommendations: { type: string; title: string; body: string }[];
}

interface StatsData {
  thisWeek?: {
    rides: number;
    distance: number;
    time: number;
    elevation: number;
    avgPower: number | null;
    avgHr: number | null;
    energy: number;
  };
  weeklyTrend?: { weekStart: string; distance: number }[];
}

// ---- Status config ----
const STATUS_MAP: Record<
  string,
  { color: string; label: string; detail: string }
> = {
  fresh: {
    color: colors.fresh,
    label: "Fresh & Ready",
    detail: "Great day for a hard effort.",
  },
  recovered: {
    color: colors.recovered,
    label: "Recovered",
    detail: "Good recovery. You can push today.",
  },
  trained: {
    color: colors.trained,
    label: "Training Absorbed",
    detail: "Balanced load — steady progress.",
  },
  tired: {
    color: colors.tired,
    label: "Fatigue Building",
    detail: "Consider an easy day.",
  },
  fatigued: {
    color: colors.fatigued,
    label: "Heavy Fatigue",
    detail: "Rest day recommended.",
  },
};

const TREND_MAP: Record<string, { icon: string; text: string; color: string }> =
  {
    building: { icon: "↗", text: "Fitness Building", color: colors.positive },
    maintaining: { icon: "→", text: "Maintaining", color: colors.warning },
    declining: { icon: "↘", text: "Fitness Declining", color: colors.danger },
  };

const ZONE_CONFIG = [
  { key: "recovery", label: "Recovery", color: "#2d4a2d" },
  { key: "endurance", label: "Endurance", color: "#38a56e" },
  { key: "tempo", label: "Tempo", color: "#d49040" },
  { key: "threshold", label: "Threshold", color: "#e05555" },
  { key: "vo2max", label: "VO₂max", color: "#a855f7" },
] as const;

const REC_ICONS: Record<string, string> = {
  ride: "🚴",
  rest: "💤",
  focus: "🎯",
  warning: "⚠️",
};

// ---- PMC cell with mini ring ----
function PmcCell({
  label,
  value,
  numericValue,
  maxValue,
  color,
  delay,
}: {
  label: string;
  value: string;
  numericValue: number;
  maxValue: number;
  color: string;
  delay?: number;
}) {
  const pct =
    maxValue > 0
      ? Math.min(Math.round((numericValue / maxValue) * 100), 100)
      : 0;
  return (
    <View style={pmcStyles.cell}>
      <ScoreRing
        score={pct}
        size={74}
        strokeWidth={3}
        label=""
        delay={delay || 200}
        displayValue={value}
        accentColor={color}
      />
      <Text style={pmcStyles.label}>{label}</Text>
    </View>
  );
}

const pmcStyles = StyleSheet.create({
  cell: {
    flex: 1,
    backgroundColor: colors.panel3,
    paddingVertical: 12,
    paddingHorizontal: 4,
    alignItems: "center",
    gap: 5,
  },
  label: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
});

// ---- Zone bar ----
function ZoneBar({
  label,
  pct,
  color,
}: {
  label: string;
  pct: number;
  color: string;
}) {
  const width = useSharedValue(0);
  useEffect(() => {
    width.value = withDelay(
      300,
      withTiming(Math.max(pct, 2), {
        duration: 600,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [pct]);
  const barStyle = useAnimatedStyle(() => ({ width: `${width.value}%` }));

  return (
    <View style={zoneStyles.row}>
      <Text style={zoneStyles.label}>{label}</Text>
      <View style={zoneStyles.track}>
        <Animated.View
          style={[zoneStyles.fill, { backgroundColor: color }, barStyle]}
        />
      </View>
      <Text style={zoneStyles.pct}>{pct}%</Text>
    </View>
  );
}

const zoneStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  label: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    color: colors.steel,
    width: 62,
    textAlign: "right",
  },
  track: {
    flex: 1,
    height: 8,
    backgroundColor: "#1a1a1a",
    borderRadius: radius.sm,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: radius.sm,
  },
  pct: {
    fontFamily: fonts.display,
    fontSize: 11,
    color: colors.steelLight,
    width: 30,
  },
});

// ---- Key metric ----
function KeyMetric({ label, value }: { label: string; value: string }) {
  return (
    <View style={keyStyles.cell}>
      <Text style={keyStyles.label}>{label}</Text>
      <Text style={keyStyles.value}>{value}</Text>
    </View>
  );
}

const keyStyles = StyleSheet.create({
  cell: { width: "48%" },
  label: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 9,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  value: {
    fontFamily: fonts.display,
    fontSize: 14,
    color: colors.chalk,
    marginTop: 2,
  },
});

// ---- Weekly volume bars ----
function WeeklyVolume({
  weeks,
}: {
  weeks: { weekStart: string; distance: number }[];
}) {
  const maxDist = Math.max(...weeks.map((w) => w.distance), 1);
  return (
    <View style={volStyles.container}>
      <Text style={volStyles.title}>Weekly Volume</Text>
      <View style={volStyles.bars}>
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
            <View key={i} style={volStyles.barCol}>
              <View
                style={[
                  volStyles.bar,
                  {
                    height: `${pct}%`,
                    backgroundColor: isCurrent
                      ? colors.cyan
                      : colors.lineStrong,
                  },
                ]}
              />
              <Text style={volStyles.barLabel}>{label}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const volStyles = StyleSheet.create({
  container: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: 14,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 10,
    color: colors.steelDark,
    textTransform: "uppercase",
    letterSpacing: 1.2,
  },
  bars: {
    flexDirection: "row",
    gap: 6,
    height: 64,
    alignItems: "flex-end",
    marginTop: 10,
  },
  barCol: {
    flex: 1,
    alignItems: "center",
    height: "100%",
    justifyContent: "flex-end",
  },
  bar: {
    width: "100%",
    minHeight: 3,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
  barLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 9,
    color: colors.steelDark,
    marginTop: 4,
    textAlign: "center",
  },
});

// ---- This Week stats ----
function ThisWeekCard({ data }: { data: StatsData["thisWeek"] }) {
  if (!data) return null;
  return (
    <View style={weekStyles.container}>
      <View style={weekStyles.headerRow}>
        <Text style={weekStyles.title}>This Week</Text>
        <Text style={weekStyles.rides}>
          {data.rides} ride{data.rides !== 1 ? "s" : ""}
        </Text>
      </View>
      <View style={weekStyles.grid}>
        <View style={weekStyles.cell}>
          <Text style={weekStyles.cellLabel}>Distance</Text>
          <Text style={weekStyles.cellValue}>
            {fmtDistance(data.distance)} {fmtDistanceUnit()}
          </Text>
        </View>
        <View style={weekStyles.cell}>
          <Text style={weekStyles.cellLabel}>Time</Text>
          <Text style={weekStyles.cellValue}>{fmtStatDuration(data.time)}</Text>
        </View>
        <View style={weekStyles.cell}>
          <Text style={weekStyles.cellLabel}>Elevation</Text>
          <Text style={weekStyles.cellValue}>
            {fmtElevation(data.elevation)} {fmtElevationUnit()}
          </Text>
        </View>
        <View style={weekStyles.cell}>
          <Text style={weekStyles.cellLabel}>Avg Power</Text>
          <Text style={weekStyles.cellValue}>
            {data.avgPower ? `${Math.round(data.avgPower)} w` : "—"}
          </Text>
        </View>
      </View>
    </View>
  );
}

const weekStyles = StyleSheet.create({
  container: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: 14,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 10,
    color: colors.steelDark,
    textTransform: "uppercase",
    letterSpacing: 1.2,
  },
  rides: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    color: colors.steel,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 1,
    backgroundColor: "#1a1a1a",
    borderRadius: radius.md,
    overflow: "hidden",
  },
  cell: {
    width: "49%",
    backgroundColor: colors.panel3,
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  cellLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 9,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  cellValue: {
    fontFamily: fonts.display,
    fontSize: 13,
    color: colors.chalk,
    marginTop: 2,
  },
});

// ---- Nutrition & Fuel card ----
const GOAL_TYPE_LABELS: Record<string, string> = {
  weight_loss: "Weight Loss",
  maintenance: "Maintenance",
  muscle_gain: "Muscle Gain",
  performance: "Performance",
};

function NutritionFuelCard({ nutrition }: { nutrition: NutritionSnapshot }) {
  const { goal, today, week } = nutrition;
  const calPct =
    goal.dailyCalorieTarget > 0
      ? Math.min(
          Math.round((today.calories / goal.dailyCalorieTarget) * 100),
          150,
        )
      : 0;
  const remaining =
    goal.dailyCalorieTarget - today.calories + today.caloriesBurned;
  const isOver = remaining < 0;

  return (
    <View style={{ gap: 12 }}>
      {/* Today's calorie balance */}
      <View style={nutStyles.balanceRow}>
        <View style={nutStyles.balanceItem}>
          <Text style={nutStyles.balanceVal}>
            {today.calories.toLocaleString()}
          </Text>
          <Text style={nutStyles.balanceLbl}>Eaten</Text>
        </View>
        <View style={nutStyles.balanceDivider} />
        <View style={nutStyles.balanceItem}>
          <Text style={[nutStyles.balanceVal, { color: colors.cyan }]}>
            {today.caloriesBurned.toLocaleString()}
          </Text>
          <Text style={nutStyles.balanceLbl}>Burned</Text>
        </View>
        <View style={nutStyles.balanceDivider} />
        <View style={nutStyles.balanceItem}>
          <Text
            style={[
              nutStyles.balanceVal,
              { color: isOver ? colors.danger : colors.positive },
            ]}
          >
            {isOver ? "+" : ""}
            {Math.abs(remaining).toLocaleString()}
          </Text>
          <Text style={nutStyles.balanceLbl}>
            {isOver ? "Over" : "Remaining"}
          </Text>
        </View>
      </View>

      {/* Progress bar */}
      <View>
        <View style={nutStyles.progressTrack}>
          <View
            style={[
              nutStyles.progressFill,
              {
                width: `${Math.min(calPct, 100)}%`,
                backgroundColor:
                  calPct > 110
                    ? colors.danger
                    : calPct > 90
                      ? colors.warning
                      : colors.positive,
              },
            ]}
          />
          {today.caloriesBurned > 0 && (
            <View
              style={[
                nutStyles.burnOverlay,
                {
                  width: `${Math.min(Math.round((today.caloriesBurned / goal.dailyCalorieTarget) * 100), 100)}%`,
                },
              ]}
            />
          )}
        </View>
        <View style={nutStyles.progressLabels}>
          <Text style={nutStyles.progressLabelText}>
            {calPct}% of {goal.dailyCalorieTarget.toLocaleString()} kcal target
          </Text>
          <Text style={nutStyles.progressLabelText}>
            {GOAL_TYPE_LABELS[goal.goalType] || goal.goalType}
          </Text>
        </View>
      </View>

      {/* Macro bars */}
      {goal.proteinGrams && (
        <View style={nutStyles.macroRow}>
          {[
            {
              label: "Protein",
              val: today.protein,
              target: goal.proteinGrams,
              color: "#60a5fa",
            },
            {
              label: "Carbs",
              val: today.carbs,
              target: goal.carbGrams,
              color: colors.warning,
            },
            {
              label: "Fat",
              val: today.fat,
              target: goal.fatGrams,
              color: "#f87171",
            },
          ].map((m) => {
            const pct =
              m.target && m.target > 0
                ? Math.min(Math.round((m.val / m.target) * 100), 100)
                : 0;
            return (
              <View key={m.label} style={nutStyles.macroItem}>
                <View style={nutStyles.macroLabelRow}>
                  <Text style={[nutStyles.macroLabel, { color: m.color }]}>
                    {m.label}
                  </Text>
                  <Text style={nutStyles.macroVal}>
                    {m.val}g{m.target ? ` / ${m.target}g` : ""}
                  </Text>
                </View>
                <View style={nutStyles.macroTrack}>
                  <View
                    style={[
                      nutStyles.macroFill,
                      { width: `${pct}%`, backgroundColor: m.color },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Weekly stats row */}
      <View style={nutStyles.weekRow}>
        <View style={nutStyles.weekItem}>
          <Text style={nutStyles.weekVal}>{week.avgCalories}</Text>
          <Text style={nutStyles.weekLbl}>Avg kcal/day</Text>
        </View>
        <View style={nutStyles.weekItem}>
          <Text style={nutStyles.weekVal}>
            {week.totalCaloriesBurned.toLocaleString()}
          </Text>
          <Text style={nutStyles.weekLbl}>Week burned</Text>
        </View>
        <View style={nutStyles.weekItem}>
          <Text style={nutStyles.weekVal}>{week.daysLogged}/7</Text>
          <Text style={nutStyles.weekLbl}>Days logged</Text>
        </View>
        {week.goalAdherence !== null && (
          <View style={nutStyles.weekItem}>
            <Text
              style={[
                nutStyles.weekVal,
                {
                  color:
                    week.goalAdherence >= 80
                      ? colors.positive
                      : week.goalAdherence >= 60
                        ? colors.warning
                        : colors.danger,
                },
              ]}
            >
              {week.goalAdherence}%
            </Text>
            <Text style={nutStyles.weekLbl}>Adherence</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const nutStyles = StyleSheet.create({
  balanceRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  balanceItem: { flex: 1, alignItems: "center" },
  balanceDivider: { width: 1, height: 28, backgroundColor: colors.line },
  balanceVal: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.chalk,
  },
  balanceLbl: {
    fontFamily: fonts.body,
    fontSize: 9,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginTop: 2,
  },
  progressTrack: {
    height: 6,
    backgroundColor: "#1a1a1a",
    borderRadius: 3,
    overflow: "hidden",
    position: "relative",
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
  },
  burnOverlay: {
    position: "absolute",
    right: 0,
    top: 0,
    height: "100%",
    backgroundColor: "rgba(110,230,255,0.15)",
    borderRadius: 3,
  },
  progressLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 4,
  },
  progressLabelText: {
    fontFamily: fonts.body,
    fontSize: 9,
    color: colors.steel,
  },
  macroRow: { gap: 8 },
  macroItem: {},
  macroLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 3,
  },
  macroLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  macroVal: {
    fontFamily: fonts.body,
    fontSize: 10,
    color: colors.steel,
  },
  macroTrack: {
    height: 4,
    backgroundColor: "#1a1a1a",
    borderRadius: 2,
    overflow: "hidden",
  },
  macroFill: {
    height: "100%",
    borderRadius: 2,
  },
  weekRow: {
    flexDirection: "row",
    backgroundColor: "#0e0e0e",
    borderRadius: radius.sm,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  weekItem: { flex: 1, alignItems: "center" },
  weekVal: {
    fontFamily: fonts.display,
    fontSize: 13,
    color: colors.chalk,
  },
  weekLbl: {
    fontFamily: fonts.body,
    fontSize: 8,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginTop: 2,
  },
});

// ---- Main screen ----
export default function TrainingScreen() {
  const [data, setData] = useState<InsightsData | null>(null);
  const [stats, setStats] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  function loadData() {
    Promise.all([
      apiFetch<InsightsData>("/api/insights"),
      apiFetch<StatsData>("/api/activities/stats").catch(() => null),
    ])
      .then(([ins, st]) => {
        setData(ins);
        setStats(st);
      })
      .catch(console.error)
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  }

  useEffect(() => {
    loadData();
  }, []);

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.content}>
          <Text style={styles.pageTitle}>Training</Text>
          <ShimmerList count={3} />
        </View>
      </SafeAreaView>
    );
  }

  if (!data) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.content}>
          <Text style={styles.pageTitle}>Training</Text>
          <View style={styles.emptyContainer}>
            <Ionicons name="pulse-outline" size={32} color={colors.steelDark} />
            <Text style={styles.emptyText}>No training data yet</Text>
            <Text style={styles.emptySubtext}>
              Import your rides to unlock training intelligence
            </Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const status = STATUS_MAP[data.recoveryStatus] || STATUS_MAP.trained;
  const trend =
    data.fitnessTrend && data.fitnessTrend !== "unknown"
      ? TREND_MAP[data.fitnessTrend]
      : null;
  const tsb = data.formScore;
  const tsbColor =
    tsb > 10 ? colors.cyan : tsb < -15 ? colors.metricHr : colors.chalk;
  const tsbStr = tsb !== 0 ? `${tsb > 0 ? "+" : ""}${Math.round(tsb)}` : "0";
  const zd = data.zoneDistribution;
  const recs = data.recommendations?.slice(0, 3) ?? [];
  const insightCards = data.insights?.slice(0, 5) ?? [];

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData();
            }}
            tintColor={colors.ember}
          />
        }
      >
        <Text style={styles.pageTitle}>Training</Text>

        {/* Training Status Hero */}
        <FadeIn delay={0}>
          <View style={styles.statusHero}>
            <View style={styles.statusRow}>
              <PulsingDot color={status.color} size={8} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.statusLabel, { color: status.color }]}>
                  {status.label}
                </Text>
                <Text style={styles.statusDetail}>{status.detail}</Text>
              </View>
            </View>
            {trend && (
              <View
                style={[styles.trendBadge, { borderColor: trend.color + "40" }]}
              >
                <Text style={[styles.trendText, { color: trend.color }]}>
                  {trend.icon} {trend.text}
                </Text>
              </View>
            )}
          </View>
        </FadeIn>

        {/* PMC Metrics */}
        <FadeIn delay={80}>
          <View style={styles.pmcContainer}>
            <View style={styles.pmcGrid}>
              <PmcCell
                label="Fitness"
                value={
                  data.fitnessScore > 0
                    ? String(Math.round(data.fitnessScore))
                    : "—"
                }
                numericValue={Math.round(data.fitnessScore)}
                maxValue={120}
                color={colors.cyan}
                delay={200}
              />
              <PmcCell
                label="Fatigue"
                value={
                  data.fatigueScore > 0
                    ? String(Math.round(data.fatigueScore))
                    : "—"
                }
                numericValue={Math.round(data.fatigueScore)}
                maxValue={120}
                color={colors.metricHr}
                delay={300}
              />
              <PmcCell
                label="Form"
                value={tsbStr}
                numericValue={Math.abs(Math.round(tsb))}
                maxValue={40}
                color={tsbColor}
                delay={400}
              />
              <PmcCell
                label="Est. FTP"
                value={data.estimatedFtp ? `${data.estimatedFtp}w` : "—"}
                numericValue={data.estimatedFtp || 0}
                maxValue={400}
                color={colors.chalk}
                delay={500}
              />
            </View>
          </View>
        </FadeIn>

        {/* Nutrition & Fuel */}
        {data.nutritionSnapshot && (
          <FadeIn delay={120}>
            <View style={styles.panel}>
              <SectionHeader accentColor={colors.positive}>
                Nutrition & Fuel
              </SectionHeader>
              <NutritionFuelCard nutrition={data.nutritionSnapshot} />
            </View>
          </FadeIn>
        )}

        {/* Zone Distribution */}
        {zd && zd.totalClassified > 0 && (
          <FadeIn delay={160}>
            <View style={styles.panel}>
              <SectionHeader>Intensity Distribution</SectionHeader>
              {ZONE_CONFIG.map((z) => (
                <ZoneBar
                  key={z.key}
                  label={z.label}
                  pct={(zd as any)[z.key]}
                  color={z.color}
                />
              ))}
              <Text style={styles.zoneFootnote}>
                Based on {zd.totalClassified} rides (90 days)
              </Text>
            </View>
          </FadeIn>
        )}

        {/* Your Next Move */}
        {recs.length > 0 && (
          <FadeIn delay={240}>
            <SectionHeader accentColor={colors.cyan}>
              Your Next Move
            </SectionHeader>
            <Stagger stagger={50}>
              {recs.map((rec, i) => (
                <View key={i} style={styles.recCard}>
                  <View style={styles.recHeader}>
                    <Text style={styles.recIcon}>
                      {REC_ICONS[rec.type] || "🎯"}
                    </Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.recTitle}>{rec.title}</Text>
                      <Text style={styles.recBody} numberOfLines={3}>
                        {rec.body}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </Stagger>
          </FadeIn>
        )}

        {/* Training Insights */}
        {insightCards.length > 0 && (
          <FadeIn delay={320}>
            <SectionHeader>Training Insights</SectionHeader>
            <Stagger stagger={40}>
              {insightCards.map((ins, i) => (
                <View key={i} style={styles.insightCard}>
                  <Text style={styles.insightTitle}>{ins.title}</Text>
                  <Text style={styles.insightBody} numberOfLines={2}>
                    {ins.body}
                  </Text>
                  {ins.metric && (
                    <Text style={styles.insightMetric}>{ins.metric}</Text>
                  )}
                </View>
              ))}
            </Stagger>
          </FadeIn>
        )}

        {/* Key Metrics with Consistency Ring */}
        <FadeIn delay={400}>
          <View style={styles.panel}>
            <SectionHeader>Key Metrics</SectionHeader>
            <View style={styles.keyWithRing}>
              <View style={styles.consistencyRing}>
                <ScoreRing
                  score={data.consistencyScore}
                  size={80}
                  strokeWidth={4}
                  label={"CONSIST\nSCORE"}
                  delay={600}
                />
              </View>
              <View style={styles.keyGrid}>
                <KeyMetric
                  label="Avg Ride"
                  value={
                    data.avgRideDurationMin > 0
                      ? `${data.avgRideDurationMin} min`
                      : "—"
                  }
                />
                <KeyMetric
                  label="Best Power"
                  value={
                    data.bestRecentPower ? `${data.bestRecentPower}w` : "—"
                  }
                />
                <KeyMetric
                  label="Longest Ride"
                  value={
                    data.longestRecentRideMiles > 0
                      ? `${data.longestRecentRideMiles} mi`
                      : "—"
                  }
                />
                <KeyMetric
                  label="HR Efficiency"
                  value={
                    data.avgHrEfficiency ? `${data.avgHrEfficiency} w/bpm` : "—"
                  }
                />
                <KeyMetric
                  label="Load Ramp"
                  value={
                    data.weeklyLoadRampPct != null
                      ? `${data.weeklyLoadRampPct > 0 ? "+" : ""}${data.weeklyLoadRampPct}%`
                      : "—"
                  }
                />
              </View>
            </View>
          </View>
        </FadeIn>

        {/* This Week */}
        {stats?.thisWeek && (
          <FadeIn delay={480}>
            <ThisWeekCard data={stats.thisWeek} />
          </FadeIn>
        )}

        {/* Weekly Volume */}
        {stats?.weeklyTrend && stats.weeklyTrend.length > 0 && (
          <FadeIn delay={560}>
            <WeeklyVolume weeks={stats.weeklyTrend} />
          </FadeIn>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg0,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.md,
  },
  pageTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.chalk,
    letterSpacing: 0.3,
  },
  // Status hero
  statusHero: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: 14,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 4,
  },
  statusLabel: {
    fontFamily: fonts.bodyBold,
    fontSize: 14,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  statusDetail: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.steel,
    marginTop: 2,
    lineHeight: 19,
  },
  trendBadge: {
    marginTop: 10,
    alignSelf: "flex-start",
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  trendText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  // PMC
  pmcContainer: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  pmcGrid: {
    flexDirection: "row",
    gap: 1,
    backgroundColor: "#1a1a1a",
  },
  // Panel
  panel: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: 14,
  },
  zoneFootnote: {
    fontFamily: fonts.body,
    fontSize: 10,
    color: colors.steelDark,
    marginTop: 6,
  },
  // Key metrics
  keyWithRing: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
  },
  consistencyRing: {
    alignItems: "center",
    paddingTop: 4,
  },
  keyGrid: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  // Recommendations
  recCard: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: 12,
    marginBottom: 8,
  },
  recHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  recIcon: {
    fontSize: 16,
    marginTop: 1,
  },
  recTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.chalk,
  },
  recBody: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.steelLight,
    marginTop: 3,
    lineHeight: 19,
  },
  // Insights
  insightCard: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderLeftWidth: 2,
    borderLeftColor: colors.lineStrong,
    borderRadius: radius.lg,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  insightTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.chalkSoft,
  },
  insightBody: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.steelLight,
    marginTop: 2,
    lineHeight: 19,
  },
  insightMetric: {
    fontFamily: fonts.display,
    fontSize: 13,
    color: colors.cyan,
    marginTop: 4,
  },
  // Empty
  emptyContainer: {
    alignItems: "center",
    paddingTop: 60,
    gap: 10,
  },
  emptyText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.chalk,
  },
  emptySubtext: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.steelDark,
  },
});
