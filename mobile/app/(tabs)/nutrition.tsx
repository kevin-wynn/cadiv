import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Dimensions,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";
import { apiDelete, apiFetch, apiPost } from "../../src/lib/api";
import { colors, fonts, radius, spacing } from "../../src/lib/theme";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const SCREEN_W = Dimensions.get("window").width;

// ═══════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════

interface MacroTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
  saturatedFat: number;
}

interface FoodLogEntry {
  id: string;
  date: string;
  meal: string;
  name: string;
  brand: string | null;
  servingSize: number;
  servingUnit: string;
  calories: number;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  isManual: boolean;
}

interface MealBreakdown {
  meal: string;
  entries: FoodLogEntry[];
  totals: MacroTotals;
}

interface DailySummary {
  date: string;
  meals: MealBreakdown[];
  totals: MacroTotals;
  goal: NutritionGoal | null;
  caloriesBurned: number;
  netCalories: number;
  goalDelta: number | null;
}

interface NutritionGoal {
  id: string;
  dailyCalorieTarget: number;
  proteinGrams: number | null;
  carbGrams: number | null;
  fatGrams: number | null;
  goal: string;
}

interface NutritionDashboard {
  goal: NutritionGoal | null;
  today: DailySummary;
  weekSummary: WeekSummary;
  streakDays: number;
}

interface WeekSummary {
  avgCalories: number;
  avgProtein: number;
  daysLogged: number;
  compliancePct: number;
  goalAdherence: number | null;
  totalCaloriesBurned: number;
  netWeeklyCalories: number;
  days: { date: string; calories: number; logged: boolean }[];
}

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
  breakfast: "sunny-outline",
  lunch: "partly-sunny-outline",
  dinner: "moon-outline",
  snack: "nutrition-outline",
};

// ═══════════════════════════════════════════════════════════════
// MAIN SCREEN
// ═══════════════════════════════════════════════════════════════

export default function NutritionScreen() {
  const [dashboard, setDashboard] = useState<NutritionDashboard | null>(null);
  const [dayData, setDayData] = useState<DailySummary | null>(null);
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [addingMeal, setAddingMeal] = useState<string | null>(null);
  const [manualEntry, setManualEntry] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [dash, day] = await Promise.all([
        apiFetch<NutritionDashboard>("/api/nutrition"),
        apiFetch<DailySummary>(`/api/nutrition/day/${selectedDate}`),
      ]);
      setDashboard(dash);
      setDayData(day);
    } catch (err) {
      console.error("Failed to load nutrition:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedDate]);

  const hasMounted = useRef(false);
  useEffect(() => {
    load();
    hasMounted.current = true;
  }, [load]);

  // Re-fetch when screen regains focus (e.g. returning from search/scan)
  useFocusEffect(
    useCallback(() => {
      if (hasMounted.current) {
        load();
      }
    }, [load]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const deleteEntry = async (id: string) => {
    Alert.alert("Delete entry?", "This will remove the food from your log.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await apiDelete(`/api/nutrition/log/${id}`);
            load();
          } catch (err) {
            console.error("Delete failed:", err);
          }
        },
      },
    ]);
  };

  const shiftDate = (days: number) => {
    const d = new Date(selectedDate + "T12:00:00");
    d.setDate(d.getDate() + days);
    setSelectedDate(d.toISOString().slice(0, 10));
  };

  const goal = dashboard?.goal ?? dayData?.goal;
  const target = goal?.dailyCalorieTarget ?? 0;
  const consumed = dayData?.totals.calories ?? 0;
  const burned = dayData?.caloriesBurned ?? 0;
  const remaining = target - consumed + burned;
  const pct = target > 0 ? Math.min((consumed / target) * 100, 100) : 0;

  // Build sections for FlatList
  type Section =
    | { type: "header" }
    | { type: "calorie_bar" }
    | { type: "date_picker" }
    | {
        type: "meal";
        meal: string;
        entries: FoodLogEntry[];
        totals?: MacroTotals;
      }
    | { type: "day_totals" }
    | { type: "week_stats" }
    | { type: "manual_form"; meal: string };

  const sections: Section[] = [];
  sections.push({ type: "header" });
  if (goal) sections.push({ type: "calorie_bar" });
  sections.push({ type: "date_picker" });

  for (const meal of MEALS) {
    const mealData = dayData?.meals.find((m) => m.meal === meal);
    sections.push({
      type: "meal",
      meal,
      entries: mealData?.entries ?? [],
      totals: mealData?.totals,
    });
    if (manualEntry === meal) {
      sections.push({ type: "manual_form", meal });
    }
  }

  if (dayData && dayData.totals.calories > 0) {
    sections.push({ type: "day_totals" });
  }
  if (dashboard?.weekSummary) {
    sections.push({ type: "week_stats" });
  }

  if (loading && !dashboard) {
    return (
      <SafeAreaView style={s.container} edges={["top"]}>
        <View style={s.loadWrap}>
          <Text style={s.loadText}>Loading nutrition…</Text>
        </View>
      </SafeAreaView>
    );
  }

  // No goal set — prompt setup
  if (!goal) {
    return (
      <SafeAreaView style={s.container} edges={["top"]}>
        <GoalSetup onComplete={load} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.container} edges={["top"]}>
      <FlatList
        data={sections}
        keyExtractor={(_, i) => `section-${i}`}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.steel}
          />
        }
        contentContainerStyle={{ paddingBottom: 100 }}
        renderItem={({ item }) => {
          switch (item.type) {
            case "header":
              return (
                <View style={s.headerRow}>
                  <View>
                    <Text style={s.headerTitle}>Nutrition</Text>
                    {dashboard?.streakDays && dashboard.streakDays > 0 ? (
                      <Text style={s.streakText}>
                        🔥 {dashboard.streakDays}-day streak
                      </Text>
                    ) : null}
                  </View>
                  <Pressable
                    style={s.scanBtn}
                    onPress={() => router.push("/nutrition/scan" as any)}
                  >
                    <Ionicons
                      name="barcode-outline"
                      size={20}
                      color={colors.ember}
                    />
                    <Text style={s.scanBtnText}>Scan</Text>
                  </Pressable>
                </View>
              );

            case "calorie_bar":
              return (
                <CalorieRingHero
                  consumed={consumed}
                  target={target}
                  burned={burned}
                  remaining={remaining}
                  protein={dayData?.totals.protein ?? 0}
                  carbs={dayData?.totals.carbs ?? 0}
                  fat={dayData?.totals.fat ?? 0}
                  proteinTarget={goal?.proteinGrams ?? null}
                  carbTarget={goal?.carbGrams ?? null}
                  fatTarget={goal?.fatGrams ?? null}
                  streakDays={dashboard?.streakDays ?? 0}
                />
              );

            case "date_picker":
              return (
                <View style={s.dateRow}>
                  <Pressable onPress={() => shiftDate(-1)} style={s.dateArrow}>
                    <Ionicons
                      name="chevron-back"
                      size={18}
                      color={colors.steel}
                    />
                  </Pressable>
                  <Text style={s.dateText}>
                    {formatDateLabel(selectedDate)}
                  </Text>
                  <Pressable onPress={() => shiftDate(1)} style={s.dateArrow}>
                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color={colors.steel}
                    />
                  </Pressable>
                  {selectedDate !== todayStr() && (
                    <Pressable onPress={() => setSelectedDate(todayStr())}>
                      <Text style={s.todayLink}>Today</Text>
                    </Pressable>
                  )}
                </View>
              );

            case "meal":
              return (
                <MealCard
                  meal={item.meal}
                  entries={item.entries}
                  totals={item.totals}
                  onScan={() =>
                    router.push(`/nutrition/scan?meal=${item.meal}` as any)
                  }
                  onManual={() =>
                    setManualEntry(manualEntry === item.meal ? null : item.meal)
                  }
                  onSearch={() =>
                    router.push(
                      `/nutrition/search?meal=${item.meal}&date=${selectedDate}` as any,
                    )
                  }
                  onDelete={deleteEntry}
                />
              );

            case "manual_form":
              return (
                <ManualEntryForm
                  meal={item.meal}
                  date={selectedDate}
                  onAdded={() => {
                    setManualEntry(null);
                    load();
                  }}
                  onCancel={() => setManualEntry(null)}
                />
              );

            case "day_totals":
              return <DayTotals day={dayData!} />;

            case "week_stats":
              return <WeekStats week={dashboard!.weekSummary} goal={goal} />;

            default:
              return null;
          }
        }}
      />
    </SafeAreaView>
  );
}

// ═══════════════════════════════════════════════════════════════
// CALORIE RING HERO
// ═══════════════════════════════════════════════════════════════

const RING_SIZE = 180;
const RING_STROKE = 10;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function CalorieRingHero({
  consumed,
  target,
  burned,
  remaining,
  protein,
  carbs,
  fat,
  proteinTarget,
  carbTarget,
  fatTarget,
  streakDays,
}: {
  consumed: number;
  target: number;
  burned: number;
  remaining: number;
  protein: number;
  carbs: number;
  fat: number;
  proteinTarget: number | null;
  carbTarget: number | null;
  fatTarget: number | null;
  streakDays: number;
}) {
  const pct = target > 0 ? Math.min(consumed / target, 1.15) : 0;
  const isOver = remaining < 0;

  // Animated ring
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(
      200,
      withTiming(Math.min(pct, 1), {
        duration: 1000,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [pct]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: RING_CIRCUMFERENCE * (1 - progress.value),
  }));

  const ringColor =
    pct > 1.05 ? colors.danger : pct > 0.9 ? colors.warning : colors.positive;

  return (
    <View style={ringStyles.container}>
      {/* Ring + center content */}
      <View style={ringStyles.ringWrap}>
        <Svg width={RING_SIZE} height={RING_SIZE}>
          <Defs>
            <LinearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={ringColor} stopOpacity="1" />
              <Stop offset="1" stopColor={ringColor} stopOpacity="0.4" />
            </LinearGradient>
          </Defs>
          {/* Track */}
          <Circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            stroke="#1a1a1a"
            strokeWidth={RING_STROKE}
            fill="none"
          />
          {/* Burn overlay arc (faint cyan) */}
          {burned > 0 && target > 0 && (
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              stroke="rgba(110,230,255,0.08)"
              strokeWidth={RING_STROKE}
              fill="none"
              strokeDasharray={`${RING_CIRCUMFERENCE}`}
              strokeDashoffset={
                RING_CIRCUMFERENCE * (1 - Math.min(burned / target, 0.5))
              }
              strokeLinecap="round"
              rotation={-90}
              origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
            />
          )}
          {/* Progress arc */}
          <AnimatedCircle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            stroke="url(#ringGrad)"
            strokeWidth={RING_STROKE}
            fill="none"
            strokeDasharray={`${RING_CIRCUMFERENCE}`}
            animatedProps={animatedProps}
            strokeLinecap="round"
            rotation={-90}
            origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
          />
        </Svg>
        {/* Center text */}
        <View style={ringStyles.center}>
          <Text style={ringStyles.centerVal}>
            {Math.round(consumed).toLocaleString()}
          </Text>
          <Text style={ringStyles.centerUnit}>kcal eaten</Text>
          {streakDays > 0 && (
            <View style={ringStyles.streakPill}>
              <Text style={ringStyles.streakText}>🔥 {streakDays}d</Text>
            </View>
          )}
        </View>
      </View>

      {/* Balance stats row */}
      <View style={ringStyles.balanceRow}>
        <View style={ringStyles.balanceItem}>
          <Ionicons name="flame-outline" size={13} color={colors.ember} />
          <View>
            <Text style={ringStyles.balanceVal}>{target.toLocaleString()}</Text>
            <Text style={ringStyles.balanceLbl}>Target</Text>
          </View>
        </View>
        <View style={ringStyles.balanceDivider} />
        <View style={ringStyles.balanceItem}>
          <Ionicons name="bicycle-outline" size={13} color={colors.cyan} />
          <View>
            <Text style={[ringStyles.balanceVal, { color: colors.cyan }]}>
              {burned.toLocaleString()}
            </Text>
            <Text style={ringStyles.balanceLbl}>Burned</Text>
          </View>
        </View>
        <View style={ringStyles.balanceDivider} />
        <View style={ringStyles.balanceItem}>
          <Ionicons
            name={isOver ? "arrow-up-outline" : "arrow-down-outline"}
            size={13}
            color={isOver ? colors.danger : colors.positive}
          />
          <View>
            <Text
              style={[
                ringStyles.balanceVal,
                { color: isOver ? colors.danger : colors.positive },
              ]}
            >
              {Math.abs(Math.round(remaining)).toLocaleString()}
            </Text>
            <Text style={ringStyles.balanceLbl}>
              {isOver ? "Over" : "Left"}
            </Text>
          </View>
        </View>
      </View>

      {/* Macro progress bars */}
      {proteinTarget && proteinTarget > 0 && (
        <View style={ringStyles.macroSection}>
          {[
            {
              label: "Protein",
              val: protein,
              max: proteinTarget,
              color: "#60a5fa",
            },
            {
              label: "Carbs",
              val: carbs,
              max: carbTarget || 0,
              color: colors.warning,
            },
            { label: "Fat", val: fat, max: fatTarget || 0, color: "#f87171" },
          ].map((m) => {
            const mPct =
              m.max > 0 ? Math.min(Math.round((m.val / m.max) * 100), 100) : 0;
            return (
              <View key={m.label} style={ringStyles.macroBar}>
                <View style={ringStyles.macroLabelRow}>
                  <View
                    style={[ringStyles.macroDot, { backgroundColor: m.color }]}
                  />
                  <Text style={ringStyles.macroLabel}>{m.label}</Text>
                  <Text style={ringStyles.macroVal}>
                    {Math.round(m.val)}g / {m.max}g
                  </Text>
                </View>
                <View style={ringStyles.macroTrack}>
                  <View
                    style={[
                      ringStyles.macroFill,
                      { width: `${mPct}%`, backgroundColor: m.color },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const ringStyles = StyleSheet.create({
  container: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    backgroundColor: colors.panel,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
  },
  ringWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 20,
    paddingBottom: 8,
  },
  center: {
    position: "absolute",
    alignItems: "center",
  },
  centerVal: {
    fontFamily: fonts.display,
    fontSize: 32,
    color: colors.chalk,
  },
  centerUnit: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.steel,
    marginTop: -2,
  },
  streakPill: {
    marginTop: 6,
    backgroundColor: "rgba(255,165,0,0.1)",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  streakText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    color: colors.warning,
  },
  balanceRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  balanceItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    justifyContent: "center",
  },
  balanceDivider: {
    width: 1,
    height: 24,
    backgroundColor: colors.line,
  },
  balanceVal: {
    fontFamily: fonts.display,
    fontSize: 15,
    color: colors.chalk,
  },
  balanceLbl: {
    fontFamily: fonts.body,
    fontSize: 8,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  macroSection: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    gap: 8,
  },
  macroBar: {},
  macroLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  macroDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  macroLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    flex: 1,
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
});

// ═══════════════════════════════════════════════════════════════
// MEAL CARD
// ═══════════════════════════════════════════════════════════════

const MEAL_ACCENT: Record<string, string> = {
  breakfast: "#f0a050",
  lunch: colors.positive,
  dinner: "#60a5fa",
  snack: "#c084fc",
};

function MealCard({
  meal,
  entries,
  totals,
  onScan,
  onManual,
  onSearch,
  onDelete,
}: {
  meal: string;
  entries: FoodLogEntry[];
  totals?: MacroTotals;
  onScan: () => void;
  onManual: () => void;
  onSearch: () => void;
  onDelete: (id: string) => void;
}) {
  const accent = MEAL_ACCENT[meal] || colors.steel;
  const totalCal = totals?.calories ? Math.round(totals.calories) : 0;

  return (
    <View style={[mc.card, { borderLeftColor: accent }]}>
      {/* Header */}
      <View style={mc.header}>
        <View style={[mc.iconWrap, { backgroundColor: accent + "15" }]}>
          <Ionicons name={MEAL_ICONS[meal] as any} size={16} color={accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={mc.title}>{MEAL_LABELS[meal]}</Text>
          {totalCal > 0 && <Text style={mc.headerCal}>{totalCal} kcal</Text>}
        </View>
      </View>

      {/* Food entries */}
      {entries.length > 0 ? (
        entries.map((entry) => (
          <Pressable
            key={entry.id}
            onLongPress={() => onDelete(entry.id)}
            style={mc.entryRow}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={mc.entryName} numberOfLines={1}>
                {entry.name}
              </Text>
              <Text style={mc.entrySub}>
                {entry.servingSize}
                {entry.servingUnit}
                {entry.brand ? ` · ${entry.brand}` : ""}
              </Text>
            </View>
            <View style={mc.entryRight}>
              <Text style={mc.entryCal}>{Math.round(entry.calories)}</Text>
              <View style={mc.macroPills}>
                {entry.protein != null && (
                  <Text style={[mc.pill, { color: "#60a5fa" }]}>
                    P{Math.round(entry.protein)}
                  </Text>
                )}
                {entry.carbs != null && (
                  <Text style={[mc.pill, { color: colors.warning }]}>
                    C{Math.round(entry.carbs)}
                  </Text>
                )}
                {entry.fat != null && (
                  <Text style={[mc.pill, { color: "#f87171" }]}>
                    F{Math.round(entry.fat)}
                  </Text>
                )}
              </View>
            </View>
          </Pressable>
        ))
      ) : (
        <View style={mc.emptyWrap}>
          <Text style={mc.emptyText}>No foods logged</Text>
        </View>
      )}

      {/* Quick-add bar */}
      <View style={mc.addBar}>
        <Pressable
          style={({ pressed }) => [mc.addBtn, pressed && { opacity: 0.7 }]}
          onPress={onSearch}
        >
          <Ionicons name="search-outline" size={14} color={colors.cyan} />
          <Text style={[mc.addBtnText, { color: colors.cyan }]}>Search</Text>
        </Pressable>
        <View style={mc.addDivider} />
        <Pressable
          style={({ pressed }) => [mc.addBtn, pressed && { opacity: 0.7 }]}
          onPress={onScan}
        >
          <Ionicons name="barcode-outline" size={14} color={colors.ember} />
          <Text style={[mc.addBtnText, { color: colors.ember }]}>Scan</Text>
        </Pressable>
        <View style={mc.addDivider} />
        <Pressable
          style={({ pressed }) => [mc.addBtn, pressed && { opacity: 0.7 }]}
          onPress={onManual}
        >
          <Ionicons name="create-outline" size={14} color={colors.steel} />
          <Text style={mc.addBtnText}>Manual</Text>
        </Pressable>
      </View>
    </View>
  );
}

const mc = StyleSheet.create({
  card: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    backgroundColor: colors.panel,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    borderLeftWidth: 3,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.chalk,
  },
  headerCal: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.steel,
    marginTop: 1,
  },
  entryRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.lineFaint,
  },
  entryName: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.chalk,
  },
  entrySub: {
    fontFamily: fonts.body,
    fontSize: 10,
    color: colors.steel,
    marginTop: 1,
  },
  entryRight: {
    alignItems: "flex-end",
  },
  entryCal: {
    fontFamily: fonts.display,
    fontSize: 15,
    color: colors.chalk,
  },
  macroPills: {
    flexDirection: "row",
    gap: 4,
    marginTop: 2,
  },
  pill: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 9,
    letterSpacing: 0.3,
  },
  emptyWrap: {
    paddingVertical: 16,
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.lineFaint,
  },
  emptyText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.muted,
  },
  addBar: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  addBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 10,
  },
  addBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  addDivider: {
    width: 1,
    backgroundColor: colors.line,
  },
});

// ═══════════════════════════════════════════════════════════════
// MANUAL ENTRY FORM (inline)
// ═══════════════════════════════════════════════════════════════

function ManualEntryForm({
  meal,
  date,
  onAdded,
  onCancel,
}: {
  meal: string;
  date: string;
  onAdded: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim() || !calories) return;
    setSaving(true);
    try {
      await apiPost("/api/nutrition/log", {
        date,
        meal,
        name: name.trim(),
        servingSize: 1,
        servingUnit: "serving",
        calories: parseInt(calories) || 0,
        protein: protein ? parseFloat(protein) : undefined,
        carbs: carbs ? parseFloat(carbs) : undefined,
        fat: fat ? parseFloat(fat) : undefined,
        isManual: true,
      });
      onAdded();
    } catch (err) {
      console.error("Failed to add:", err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={s.manualForm}>
      <TextInput
        style={s.input}
        placeholder="Food name"
        placeholderTextColor={colors.muted}
        value={name}
        onChangeText={setName}
        autoFocus
      />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TextInput
          style={[s.input, { flex: 1 }]}
          placeholder="Calories"
          placeholderTextColor={colors.muted}
          value={calories}
          onChangeText={setCalories}
          keyboardType="numeric"
        />
        <TextInput
          style={[s.input, { flex: 1 }]}
          placeholder="Protein"
          placeholderTextColor={colors.muted}
          value={protein}
          onChangeText={setProtein}
          keyboardType="numeric"
        />
        <TextInput
          style={[s.input, { flex: 1 }]}
          placeholder="Carbs"
          placeholderTextColor={colors.muted}
          value={carbs}
          onChangeText={setCarbs}
          keyboardType="numeric"
        />
        <TextInput
          style={[s.input, { flex: 1 }]}
          placeholder="Fat"
          placeholderTextColor={colors.muted}
          value={fat}
          onChangeText={setFat}
          keyboardType="numeric"
        />
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable style={s.cancelBtn} onPress={onCancel}>
          <Text style={s.cancelBtnText}>Cancel</Text>
        </Pressable>
        <Pressable
          style={[s.saveBtn, (!name.trim() || !calories) && { opacity: 0.4 }]}
          onPress={handleSave}
          disabled={saving || !name.trim() || !calories}
        >
          <Text style={s.saveBtnText}>{saving ? "Saving…" : "Add"}</Text>
        </Pressable>
      </View>
    </View>
  );
}

// ═══════════════════════════════════════════════════════════════
// DAY TOTALS
// ═══════════════════════════════════════════════════════════════

function DayTotals({ day }: { day: DailySummary }) {
  const t = day.totals;
  const totalMacroCal = t.protein * 4 + t.carbs * 4 + t.fat * 9;
  return (
    <View style={s.totalsCard}>
      <Text style={s.sectionLabel}>DAY TOTALS</Text>
      <View style={s.macroRow}>
        <MacroCell label="Calories" value={`${t.calories}`} unit="kcal" />
        <MacroCell label="Protein" value={`${t.protein}`} unit="g" />
        <MacroCell label="Carbs" value={`${t.carbs}`} unit="g" />
        <MacroCell label="Fat" value={`${t.fat}`} unit="g" />
      </View>
      {totalMacroCal > 0 && (
        <View style={s.splitRow}>
          <Text style={[s.splitText, { color: "#60a5fa" }]}>
            P {Math.round(((t.protein * 4) / totalMacroCal) * 100)}%
          </Text>
          <Text style={[s.splitText, { color: colors.warning }]}>
            C {Math.round(((t.carbs * 4) / totalMacroCal) * 100)}%
          </Text>
          <Text style={[s.splitText, { color: "#f87171" }]}>
            F {Math.round(((t.fat * 9) / totalMacroCal) * 100)}%
          </Text>
        </View>
      )}
      {day.caloriesBurned > 0 && (
        <View style={s.deltRow}>
          <Text style={s.deltLabel}>Training burned</Text>
          <Text style={[s.deltVal, { color: colors.cyan }]}>
            {day.caloriesBurned.toLocaleString()} kcal
          </Text>
        </View>
      )}
      {day.goalDelta !== null && (
        <View style={s.deltRow}>
          <Text style={s.deltLabel}>vs Goal</Text>
          <Text
            style={[
              s.deltVal,
              { color: day.goalDelta > 0 ? colors.danger : colors.positive },
            ]}
          >
            {day.goalDelta > 0 ? "+" : ""}
            {day.goalDelta.toLocaleString()} kcal
          </Text>
        </View>
      )}
    </View>
  );
}

function MacroCell({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <View style={{ alignItems: "center", flex: 1 }}>
      <Text style={s.macroCellVal}>
        {value}
        <Text style={s.macroCellUnit}> {unit}</Text>
      </Text>
      <Text style={s.macroCellLabel}>{label}</Text>
    </View>
  );
}

// ═══════════════════════════════════════════════════════════════
// WEEK STATS
// ═══════════════════════════════════════════════════════════════

function WeekStats({ week, goal }: { week: WeekSummary; goal: NutritionGoal }) {
  const dayLabels = ["M", "T", "W", "T", "F", "S", "S"];
  const maxCal = Math.max(...week.days.map((d) => d.calories), 1);

  return (
    <View style={s.weekCard}>
      <Text style={s.sectionLabel}>THIS WEEK</Text>

      {/* Mini bar chart */}
      <View style={s.barsRow}>
        {week.days.map((d, i) => {
          const h =
            d.calories > 0 ? Math.max((d.calories / maxCal) * 40, 3) : 2;
          const over = d.calories > goal.dailyCalorieTarget * 1.1;
          return (
            <View key={d.date} style={s.barCol}>
              <View
                style={[
                  s.bar,
                  {
                    height: h,
                    backgroundColor: d.logged
                      ? over
                        ? colors.danger
                        : colors.positive
                      : colors.line,
                  },
                ]}
              />
              <Text style={s.barLabel}>{dayLabels[i]}</Text>
            </View>
          );
        })}
      </View>

      <View style={s.weekGrid}>
        <View style={s.weekCell}>
          <Text style={s.weekCellVal}>{week.avgCalories}</Text>
          <Text style={s.weekCellLabel}>Avg Cal</Text>
        </View>
        <View style={s.weekCell}>
          <Text style={s.weekCellVal}>{week.avgProtein}g</Text>
          <Text style={s.weekCellLabel}>Avg Protein</Text>
        </View>
        <View style={s.weekCell}>
          <Text style={s.weekCellVal}>{week.daysLogged}/7</Text>
          <Text style={s.weekCellLabel}>Days Logged</Text>
        </View>
        <View style={s.weekCell}>
          <Text style={s.weekCellVal}>{week.compliancePct}%</Text>
          <Text style={s.weekCellLabel}>Compliance</Text>
        </View>
      </View>
    </View>
  );
}

// ═══════════════════════════════════════════════════════════════
// GOAL SETUP (initial)
// ═══════════════════════════════════════════════════════════════

const GOAL_OPTIONS = [
  {
    key: "weight_loss",
    label: "Lose Weight",
    cal: 1800,
    p: 160,
    c: 180,
    f: 60,
  },
  { key: "maintenance", label: "Maintain", cal: 2200, p: 140, c: 260, f: 75 },
  {
    key: "muscle_gain",
    label: "Build Muscle",
    cal: 2800,
    p: 180,
    c: 320,
    f: 85,
  },
  {
    key: "performance",
    label: "Performance",
    cal: 2500,
    p: 150,
    c: 300,
    f: 80,
  },
];

const ACTIVITY_LEVEL_OPTIONS = [
  { key: "sedentary", label: "Sedentary", desc: "Desk job, little exercise" },
  { key: "light", label: "Light", desc: "Light exercise 1-3 days/wk" },
  { key: "moderate", label: "Moderate", desc: "Exercise 3-5 days/wk" },
  { key: "active", label: "Active", desc: "Hard exercise 6-7 days/wk" },
  { key: "very_active", label: "Very Active", desc: "Intense + physical job" },
];

function GoalSetup({ onComplete }: { onComplete: () => void }) {
  const [step, setStep] = useState(0);
  const [units, setUnits] = useState<"imperial" | "metric">("imperial");

  // Body metrics
  const [weightLbs, setWeightLbs] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [heightFt, setHeightFt] = useState("");
  const [heightIn, setHeightIn] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [age, setAge] = useState("");
  const [sex, setSex] = useState("male");

  // Activity & goal
  const [activityLevel, setActivityLevel] = useState("moderate");
  const [selected, setSelected] = useState("maintenance");
  const [saving, setSaving] = useState(false);

  const getMetricValues = () => {
    const wKg =
      units === "imperial"
        ? Math.round((parseFloat(weightLbs) / 2.205) * 10) / 10
        : parseFloat(weightKg) || 0;
    const hCm =
      units === "imperial"
        ? Math.round(
            (parseInt(heightFt) || 0) * 30.48 +
              (parseInt(heightIn) || 0) * 2.54,
          )
        : parseFloat(heightCm) || 0;
    return { wKg, hCm };
  };

  const canAdvance = () => {
    if (step === 0) {
      const ageN = parseInt(age) || 0;
      if (ageN <= 0) return false;
      if (units === "imperial") {
        return (
          (parseFloat(weightLbs) || 0) > 0 && (parseInt(heightFt) || 0) > 0
        );
      }
      return (parseFloat(weightKg) || 0) > 0 && (parseFloat(heightCm) || 0) > 0;
    }
    return true;
  };

  const handleSave = async () => {
    setSaving(true);
    const { wKg, hCm } = getMetricValues();
    try {
      await apiPost("/api/nutrition/goal", {
        weightKg: wKg,
        heightCm: hCm,
        age: parseInt(age) || 30,
        sex,
        activityLevel,
        goal: selected,
        autoCalories: true,
      });
      onComplete();
    } catch (err) {
      console.error("Failed to save goal:", err);
    } finally {
      setSaving(false);
    }
  };

  const stepLabels = ["About You", "Activity", "Goal"];

  return (
    <View style={s.goalSetup}>
      {/* Step indicator */}
      <View style={gs.stepRow}>
        {stepLabels.map((label, i) => (
          <View key={label} style={gs.stepItem}>
            <View
              style={[
                gs.stepBar,
                i <= step ? gs.stepBarActive : gs.stepBarInactive,
              ]}
            />
            <Text style={[gs.stepLabel, i <= step && gs.stepLabelActive]}>
              {label}
            </Text>
          </View>
        ))}
      </View>

      {step === 0 && (
        <View style={gs.stepContent}>
          <Text style={s.goalTitle}>About You</Text>
          <Text style={s.goalSub}>
            We'll calculate your daily calorie needs from these metrics.
          </Text>

          {/* Unit toggle */}
          <View style={gs.unitRow}>
            {(["imperial", "metric"] as const).map((u) => (
              <Pressable
                key={u}
                style={[gs.unitPill, units === u && gs.unitPillActive]}
                onPress={() => setUnits(u)}
              >
                <Text
                  style={[
                    gs.unitPillText,
                    units === u && gs.unitPillTextActive,
                  ]}
                >
                  {u === "imperial" ? "lbs / ft" : "kg / cm"}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Sex */}
          <Text style={gs.fieldLabel}>SEX</Text>
          <View style={gs.sexRow}>
            {["male", "female"].map((opt) => (
              <Pressable
                key={opt}
                style={[gs.sexPill, sex === opt && gs.sexPillActive]}
                onPress={() => setSex(opt)}
              >
                <Text
                  style={[gs.sexPillText, sex === opt && gs.sexPillTextActive]}
                >
                  {opt.charAt(0).toUpperCase() + opt.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Age */}
          <Text style={gs.fieldLabel}>AGE</Text>
          <TextInput
            style={gs.fieldInput}
            value={age}
            onChangeText={setAge}
            keyboardType="numeric"
            placeholder="30"
            placeholderTextColor={colors.muted}
          />

          {/* Weight */}
          <Text style={gs.fieldLabel}>
            WEIGHT ({units === "imperial" ? "LBS" : "KG"})
          </Text>
          <TextInput
            style={gs.fieldInput}
            value={units === "imperial" ? weightLbs : weightKg}
            onChangeText={units === "imperial" ? setWeightLbs : setWeightKg}
            keyboardType="numeric"
            placeholder={units === "imperial" ? "165" : "75"}
            placeholderTextColor={colors.muted}
          />

          {/* Height */}
          <Text style={gs.fieldLabel}>HEIGHT</Text>
          {units === "imperial" ? (
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <TextInput
                  style={gs.fieldInput}
                  value={heightFt}
                  onChangeText={setHeightFt}
                  keyboardType="numeric"
                  placeholder="5"
                  placeholderTextColor={colors.muted}
                />
                <Text style={gs.fieldHint}>feet</Text>
              </View>
              <View style={{ flex: 1 }}>
                <TextInput
                  style={gs.fieldInput}
                  value={heightIn}
                  onChangeText={setHeightIn}
                  keyboardType="numeric"
                  placeholder="10"
                  placeholderTextColor={colors.muted}
                />
                <Text style={gs.fieldHint}>inches</Text>
              </View>
            </View>
          ) : (
            <TextInput
              style={gs.fieldInput}
              value={heightCm}
              onChangeText={setHeightCm}
              keyboardType="numeric"
              placeholder="178"
              placeholderTextColor={colors.muted}
            />
          )}
        </View>
      )}

      {step === 1 && (
        <View style={gs.stepContent}>
          <Text style={s.goalTitle}>Activity Level</Text>
          <Text style={s.goalSub}>
            Your baseline activity outside cycling. We'll refine this using your
            actual training data over time.
          </Text>
          <View style={{ gap: 8, marginTop: spacing.md }}>
            {ACTIVITY_LEVEL_OPTIONS.map((lvl) => (
              <Pressable
                key={lvl.key}
                style={[
                  gs.activityOption,
                  activityLevel === lvl.key && gs.activityOptionActive,
                ]}
                onPress={() => setActivityLevel(lvl.key)}
              >
                <Text
                  style={[
                    gs.activityLabel,
                    activityLevel === lvl.key && gs.activityLabelActive,
                  ]}
                >
                  {lvl.label}
                </Text>
                <Text style={gs.activityDesc}>{lvl.desc}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {step === 2 && (
        <View style={gs.stepContent}>
          <Text style={s.goalTitle}>Your Goal</Text>
          <Text style={s.goalSub}>
            We'll calculate daily calorie and macro targets automatically.
          </Text>
          <View style={s.goalGrid}>
            {GOAL_OPTIONS.map((opt) => (
              <Pressable
                key={opt.key}
                style={[
                  s.goalOption,
                  selected === opt.key && s.goalOptionActive,
                ]}
                onPress={() => setSelected(opt.key)}
              >
                <Text
                  style={[
                    s.goalOptionText,
                    selected === opt.key && s.goalOptionTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
                <Text style={gs.goalDesc}>
                  {opt.key === "weight_loss"
                    ? "~500 kcal deficit"
                    : opt.key === "muscle_gain"
                      ? "~300 kcal surplus"
                      : opt.key === "performance"
                        ? "~200 kcal surplus"
                        : "Maintain weight"}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Summary */}
          <View style={gs.summaryBox}>
            <Text style={gs.summaryTitle}>YOUR PROFILE</Text>
            <View style={gs.summaryGrid}>
              <Text style={gs.summaryItem}>
                <Text style={gs.summaryLabel}>Sex: </Text>
                {sex}
              </Text>
              <Text style={gs.summaryItem}>
                <Text style={gs.summaryLabel}>Age: </Text>
                {age || "—"}
              </Text>
              <Text style={gs.summaryItem}>
                <Text style={gs.summaryLabel}>Weight: </Text>
                {units === "imperial" ? `${weightLbs} lbs` : `${weightKg} kg`}
              </Text>
              <Text style={gs.summaryItem}>
                <Text style={gs.summaryLabel}>Height: </Text>
                {units === "imperial"
                  ? `${heightFt}'${heightIn}"`
                  : `${heightCm} cm`}
              </Text>
              <Text style={gs.summaryItem}>
                <Text style={gs.summaryLabel}>Activity: </Text>
                {activityLevel.replace("_", " ")}
              </Text>
            </View>
            <Text style={gs.summaryNote}>
              Calories and macros will be calculated for you and adjusted as you
              train.
            </Text>
          </View>
        </View>
      )}

      {/* Navigation */}
      <View style={gs.navRow}>
        {step > 0 && (
          <Pressable style={gs.backBtn} onPress={() => setStep(step - 1)}>
            <Text style={gs.backBtnText}>Back</Text>
          </Pressable>
        )}
        {step < 2 ? (
          <Pressable
            style={[gs.nextBtn, !canAdvance() && { opacity: 0.4 }]}
            onPress={() => setStep(step + 1)}
            disabled={!canAdvance()}
          >
            <Text style={gs.nextBtnText}>Continue</Text>
          </Pressable>
        ) : (
          <Pressable
            style={[gs.nextBtn, saving && { opacity: 0.5 }]}
            onPress={handleSave}
            disabled={saving}
          >
            <Text style={gs.nextBtnText}>
              {saving ? "Calculating…" : "Calculate & Save"}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const gs = StyleSheet.create({
  stepRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: spacing.lg,
  },
  stepItem: { flex: 1 },
  stepBar: { height: 3, borderRadius: 2 },
  stepBarActive: { backgroundColor: colors.ember },
  stepBarInactive: { backgroundColor: colors.panel2 },
  stepLabel: {
    fontFamily: fonts.body,
    fontSize: 9,
    color: colors.muted,
    marginTop: 4,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  stepLabelActive: { color: colors.chalk },
  stepContent: { flex: 1 },

  unitRow: { flexDirection: "row", gap: 8, marginBottom: spacing.md },
  unitPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radius.sm,
    backgroundColor: colors.panel2,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.line,
  },
  unitPillActive: {
    borderColor: colors.ember,
    backgroundColor: "rgba(255,77,31,0.08)",
  },
  unitPillText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: colors.steel,
  },
  unitPillTextActive: { color: colors.ember },

  fieldLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 9,
    color: colors.steel,
    letterSpacing: 0.8,
    marginBottom: 6,
    marginTop: spacing.sm,
  },
  fieldInput: {
    backgroundColor: colors.panel,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.lineStrong,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.chalk,
  },
  fieldHint: {
    fontFamily: fonts.body,
    fontSize: 9,
    color: colors.steel,
    marginTop: 2,
  },

  sexRow: { flexDirection: "row", gap: 8 },
  sexPill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.sm,
    backgroundColor: colors.panel2,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.line,
  },
  sexPillActive: {
    borderColor: colors.ember,
    backgroundColor: "rgba(255,77,31,0.08)",
  },
  sexPillText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.steel,
  },
  sexPillTextActive: { color: colors.ember },

  activityOption: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.panel,
  },
  activityOptionActive: {
    borderColor: colors.ember,
    backgroundColor: "rgba(255,77,31,0.08)",
  },
  activityLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.chalk,
  },
  activityLabelActive: { color: colors.ember },
  activityDesc: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.steel,
    marginTop: 2,
  },

  goalDesc: {
    fontFamily: fonts.body,
    fontSize: 9,
    color: colors.steel,
    marginTop: 2,
  },

  summaryBox: {
    backgroundColor: colors.panel,
    borderRadius: radius.sm,
    padding: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    marginTop: spacing.md,
  },
  summaryTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 9,
    color: colors.steel,
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  summaryGrid: { gap: 4 },
  summaryItem: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.chalk,
    textTransform: "capitalize",
  },
  summaryLabel: { color: colors.steel },
  summaryNote: {
    fontFamily: fonts.body,
    fontSize: 10,
    color: colors.steel,
    marginTop: 10,
    lineHeight: 15,
  },

  navRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: spacing.lg,
  },
  backBtn: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  backBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.steel,
  },
  nextBtn: {
    flex: 1,
    alignItems: "center",
    backgroundColor: colors.ember,
    borderRadius: radius.md,
    paddingVertical: 14,
  },
  nextBtnText: { fontFamily: fonts.bodySemiBold, fontSize: 15, color: "#fff" },
});

// ═══════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function formatDateLabel(dateStr: string): string {
  if (dateStr === todayStr()) return "Today";
  const d = new Date(dateStr + "T12:00:00");
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (dateStr === yesterday.toISOString().slice(0, 10)) return "Yesterday";
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

// ═══════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg0 },
  loadWrap: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadText: { color: colors.steel, fontFamily: fonts.body, fontSize: 14 },

  // Header
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  headerTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 22,
    color: colors.chalk,
  },
  streakText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.warning,
    marginTop: 2,
  },
  scanBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,77,31,0.1)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.md,
  },
  scanBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.ember,
  },

  // Date picker
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingVertical: spacing.sm,
  },
  dateArrow: { padding: 4 },
  dateText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.chalk,
    minWidth: 120,
    textAlign: "center",
  },
  todayLink: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: colors.cyan,
  },

  // Manual form
  manualForm: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    backgroundColor: colors.panel2,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.lineStrong,
  },
  input: {
    backgroundColor: colors.bg1,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.lineStrong,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.chalk,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.lineStrong,
  },
  cancelBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.steel,
  },
  saveBtn: {
    flex: 1,
    backgroundColor: colors.ember,
    borderRadius: radius.sm,
    paddingVertical: 10,
    alignItems: "center",
  },
  saveBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: "#fff",
  },

  // Day totals
  totalsCard: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    backgroundColor: colors.panel,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  sectionLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    color: colors.steel,
    letterSpacing: 1,
    marginBottom: spacing.sm,
  },
  macroRow: { flexDirection: "row", marginBottom: spacing.sm },
  macroCellVal: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.chalk,
  },
  macroCellUnit: {
    fontSize: 10,
    color: colors.steel,
  },
  macroCellLabel: {
    fontFamily: fonts.body,
    fontSize: 9,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginTop: 1,
  },
  splitRow: {
    flexDirection: "row",
    gap: 12,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  splitText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
  },
  deltRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    marginTop: spacing.sm,
  },
  deltLabel: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.steel,
  },
  deltVal: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
  },

  // Week stats
  weekCard: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    backgroundColor: colors.panel,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  barsRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 4,
    marginBottom: spacing.md,
    height: 50,
  },
  barCol: { flex: 1, alignItems: "center", justifyContent: "flex-end" },
  bar: { width: "80%", borderRadius: 2, minHeight: 2 },
  barLabel: {
    fontFamily: fonts.body,
    fontSize: 9,
    color: colors.steel,
    marginTop: 3,
  },
  weekGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  weekCell: {
    width: "50%",
    paddingVertical: spacing.xs,
  },
  weekCellVal: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.chalk,
  },
  weekCellLabel: {
    fontFamily: fonts.body,
    fontSize: 9,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginTop: 1,
  },

  // Goal setup
  goalSetup: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxxl,
  },
  goalTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 22,
    color: colors.chalk,
    marginBottom: spacing.xs,
  },
  goalSub: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.steel,
    marginBottom: spacing.xl,
  },
  goalGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: spacing.xl,
  },
  goalOption: {
    width: "48%",
    backgroundColor: colors.panel,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  goalOptionActive: {
    borderColor: colors.ember,
    backgroundColor: "rgba(255,77,31,0.06)",
  },
  goalOptionText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.steel,
  },
  goalOptionTextActive: { color: colors.ember },
  goalOptionCal: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.muted,
    marginTop: 2,
  },
  goalInputLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: spacing.xs,
  },
  goalInput: {
    backgroundColor: colors.panel,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.lineStrong,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.chalk,
    marginBottom: spacing.xl,
  },
  goalSaveBtn: {
    backgroundColor: colors.ember,
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: "center",
  },
  goalSaveBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: "#fff",
  },
});
