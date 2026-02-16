import { prisma } from "../lib/db.js";

// ═══════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════

export interface NutritionGoalView {
  id: string;
  weightKg: number | null;
  heightCm: number | null;
  age: number | null;
  sex: string | null;
  activityLevel: string;
  computedBmr: number | null;
  computedTdee: number | null;
  dailyCalorieTarget: number;
  proteinGrams: number | null;
  carbGrams: number | null;
  fatGrams: number | null;
  fiberGrams: number | null;
  goal: string;
  targetWeightKg: number | null;
  weeklyWeightChangeKg: number | null;
  activityMultiplier: number;
  autoCalories: boolean;
}

export interface FoodLogEntry {
  id: string;
  date: string;
  meal: string;
  name: string;
  brand: string | null;
  barcode: string | null;
  servingSize: number;
  servingUnit: string;
  calories: number;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  fiber: number | null;
  sugar: number | null;
  sodium: number | null;
  saturatedFat: number | null;
  isManual: boolean;
  createdAt: string;
}

export interface MacroTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
  saturatedFat: number;
}

export interface MealBreakdown {
  meal: string;
  entries: FoodLogEntry[];
  totals: MacroTotals;
}

export interface DailySummary {
  date: string;
  meals: MealBreakdown[];
  totals: MacroTotals;
  goal: NutritionGoalView | null;
  caloriesBurned: number; // from training activities
  netCalories: number; // consumed - burned
  goalDelta: number | null; // consumed - target (negative = deficit)
}

export interface WeeklyNutritionSummary {
  weekStart: string;
  weekEnd: string;
  days: {
    date: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    caloriesBurned: number;
    netCalories: number;
    logged: boolean;
  }[];
  avgCalories: number;
  avgProtein: number;
  avgCarbs: number;
  avgFat: number;
  avgFiber: number;
  totalCaloriesBurned: number;
  totalCaloriesConsumed: number;
  netWeeklyCalories: number;
  daysLogged: number;
  compliancePct: number; // % of days with logged food
  goalAdherence: number | null; // % how close to calorie target on avg
}

export interface NutritionDashboard {
  goal: NutritionGoalView | null;
  today: DailySummary;
  weekSummary: WeeklyNutritionSummary;
  recentLogs: FoodLogEntry[];
  streakDays: number; // consecutive days with logged food
}

// ═══════════════════════════════════════════════════════════════
// GOAL MANAGEMENT
// ═══════════════════════════════════════════════════════════════

export async function getNutritionGoal(
  userId: string,
): Promise<NutritionGoalView | null> {
  const goal = await prisma.nutritionGoal.findUnique({ where: { userId } });
  if (!goal) return null;
  return {
    id: goal.id,
    weightKg: goal.weightKg,
    heightCm: goal.heightCm,
    age: goal.age,
    sex: goal.sex,
    activityLevel: goal.activityLevel,
    computedBmr: goal.computedBmr,
    computedTdee: goal.computedTdee,
    dailyCalorieTarget: goal.dailyCalorieTarget,
    proteinGrams: goal.proteinGrams,
    carbGrams: goal.carbGrams,
    fatGrams: goal.fatGrams,
    fiberGrams: goal.fiberGrams,
    goal: goal.goal,
    targetWeightKg: goal.targetWeightKg,
    weeklyWeightChangeKg: goal.weeklyWeightChangeKg,
    activityMultiplier: goal.activityMultiplier,
    autoCalories: goal.autoCalories,
  };
}

export interface SaveGoalInput {
  weightKg?: number;
  heightCm?: number;
  age?: number;
  sex?: string;
  activityLevel?: string;
  dailyCalorieTarget?: number;
  proteinGrams?: number;
  carbGrams?: number;
  fatGrams?: number;
  fiberGrams?: number;
  goal: string;
  targetWeightKg?: number;
  weeklyWeightChangeKg?: number;
  activityMultiplier?: number;
  autoCalories?: boolean;
}

export async function saveNutritionGoal(
  userId: string,
  data: SaveGoalInput,
): Promise<NutritionGoalView> {
  // Compute BMR, TDEE, and calorie target from body metrics if provided
  const computed = computeNutritionTargets(data);

  const record: any = {
    ...data,
    computedBmr: computed.bmr,
    computedTdee: computed.tdee,
    dailyCalorieTarget: computed.dailyCalorieTarget,
    proteinGrams: data.proteinGrams ?? computed.proteinGrams,
    carbGrams: data.carbGrams ?? computed.carbGrams,
    fatGrams: data.fatGrams ?? computed.fatGrams,
    autoCalories: data.autoCalories ?? true,
    activityLevel: data.activityLevel ?? "moderate",
    activityMultiplier: computed.activityMultiplier,
  };

  const existing = await prisma.nutritionGoal.findUnique({
    where: { userId },
  });

  if (existing) {
    await prisma.nutritionGoal.update({
      where: { userId },
      data: record,
    });
  } else {
    await prisma.nutritionGoal.create({ data: { userId, ...record } });
  }

  return (await getNutritionGoal(userId))!;
}

// ═══════════════════════════════════════════════════════════════
// TDEE CALCULATOR (Mifflin-St Jeor)
// ═══════════════════════════════════════════════════════════════

const ACTIVITY_MULTIPLIERS: Record<string, number> = {
  sedentary: 1.2, // desk job, no exercise
  light: 1.375, // light exercise 1-3 days/week
  moderate: 1.55, // moderate exercise 3-5 days/week
  active: 1.725, // hard exercise 6-7 days/week
  very_active: 1.9, // very hard exercise + physical job
};

const GOAL_CALORIE_ADJUSTMENTS: Record<string, number> = {
  weight_loss: -500, // ~0.45 kg/week loss
  maintenance: 0,
  muscle_gain: 300, // lean surplus
  performance: 200, // slight surplus for training adaptation
};

interface ComputedTargets {
  bmr: number | null;
  tdee: number | null;
  dailyCalorieTarget: number;
  activityMultiplier: number;
  proteinGrams: number | null;
  carbGrams: number | null;
  fatGrams: number | null;
}

function computeNutritionTargets(data: SaveGoalInput): ComputedTargets {
  const multiplier =
    ACTIVITY_MULTIPLIERS[data.activityLevel ?? "moderate"] ?? 1.55;

  // If we have body metrics, compute BMR using Mifflin-St Jeor
  if (data.weightKg && data.heightCm && data.age && data.sex) {
    let bmr: number;
    if (data.sex === "male") {
      bmr = 10 * data.weightKg + 6.25 * data.heightCm - 5 * data.age + 5;
    } else {
      bmr = 10 * data.weightKg + 6.25 * data.heightCm - 5 * data.age - 161;
    }
    bmr = Math.round(bmr);

    const tdee = Math.round(bmr * multiplier);
    const goalAdj = GOAL_CALORIE_ADJUSTMENTS[data.goal] ?? 0;
    const target = Math.round(tdee + goalAdj);

    // Auto-compute macros based on goal and body weight
    const macros = computeMacros(data.weightKg, target, data.goal);

    return {
      bmr,
      tdee,
      dailyCalorieTarget:
        data.autoCalories === false && data.dailyCalorieTarget
          ? data.dailyCalorieTarget
          : Math.max(target, 1200), // safety floor
      activityMultiplier: multiplier,
      ...macros,
    };
  }

  // No body metrics — use manual target or a sensible default
  return {
    bmr: null,
    tdee: null,
    dailyCalorieTarget: data.dailyCalorieTarget ?? 2200,
    activityMultiplier: multiplier,
    proteinGrams: null,
    carbGrams: null,
    fatGrams: null,
  };
}

function computeMacros(
  weightKg: number,
  calorieTarget: number,
  goal: string,
): { proteinGrams: number; carbGrams: number; fatGrams: number } {
  // Protein: higher for muscle gain & weight loss (to preserve lean mass)
  let proteinPerKg: number;
  switch (goal) {
    case "weight_loss":
      proteinPerKg = 2.2; // high protein during deficit
      break;
    case "muscle_gain":
      proteinPerKg = 2.0;
      break;
    case "performance":
      proteinPerKg = 1.8;
      break;
    default:
      proteinPerKg = 1.6; // maintenance
  }
  const proteinGrams = Math.round(weightKg * proteinPerKg);
  const proteinCal = proteinGrams * 4;

  // Fat: 25-30% of calories
  const fatPct = goal === "weight_loss" ? 0.25 : 0.28;
  const fatCal = Math.round(calorieTarget * fatPct);
  const fatGrams = Math.round(fatCal / 9);

  // Carbs: remainder
  const carbCal = calorieTarget - proteinCal - fatCal;
  const carbGrams = Math.max(Math.round(carbCal / 4), 50); // minimum 50g

  return { proteinGrams, carbGrams, fatGrams };
}

// Recalculate calorie target based on recent actual training volume
// Call this periodically (e.g. from dashboard load) to adapt targets
export async function recalculateTargetFromActivity(
  userId: string,
): Promise<NutritionGoalView | null> {
  const goal = await prisma.nutritionGoal.findUnique({ where: { userId } });
  if (!goal || !goal.autoCalories || !goal.computedTdee) return null;

  // Get average daily training burn over the last 14 days
  const now = new Date();
  const twoWeeksAgo = new Date(now);
  twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);

  const activities = await prisma.stravaActivity.findMany({
    where: {
      userId,
      startDate: { gte: twoWeeksAgo, lt: now },
    },
    select: { calories: true, kilojoules: true, movingTime: true },
  });

  if (activities.length < 3) return null; // not enough data to adjust

  let totalBurned = 0;
  for (const a of activities) {
    if (a.calories && a.calories > 0) {
      totalBurned += a.calories;
    } else if (a.kilojoules && a.kilojoules > 0) {
      totalBurned += Math.round(a.kilojoules * 0.956);
    } else {
      totalBurned += Math.round(((a.movingTime ?? 0) / 60) * 8);
    }
  }

  const avgDailyBurn = Math.round(totalBurned / 14);

  // Compute an activity-adjusted TDEE:
  // Base TDEE already includes a general activity multiplier,
  // but we can refine with actual training data.
  // The base multiplier accounts for ~moderate non-exercise activity.
  // Actual exercise calories are on top of that sedentary base.
  const baseBmr = goal.computedBmr ?? 1800;
  const neatMultiplier = 1.2; // sedentary base (NEAT only)
  const adjustedTdee = Math.round(baseBmr * neatMultiplier + avgDailyBurn);

  const goalAdj = GOAL_CALORIE_ADJUSTMENTS[goal.goal] ?? 0;
  const newTarget = Math.max(Math.round(adjustedTdee + goalAdj), 1200);

  // Only update if meaningfully different (>50 kcal change)
  if (Math.abs(newTarget - goal.dailyCalorieTarget) < 50) return null;

  const macros = goal.weightKg
    ? computeMacros(goal.weightKg, newTarget, goal.goal)
    : {
        proteinGrams: goal.proteinGrams,
        carbGrams: goal.carbGrams,
        fatGrams: goal.fatGrams,
      };

  await prisma.nutritionGoal.update({
    where: { userId },
    data: {
      dailyCalorieTarget: newTarget,
      computedTdee: adjustedTdee,
      proteinGrams: macros.proteinGrams,
      carbGrams: macros.carbGrams,
      fatGrams: macros.fatGrams,
    },
  });

  return (await getNutritionGoal(userId))!;
}

// ═══════════════════════════════════════════════════════════════
// FOOD LOG CRUD
// ═══════════════════════════════════════════════════════════════

export async function addFoodLog(
  userId: string,
  entry: {
    date: string; // ISO date string YYYY-MM-DD
    meal: string;
    name: string;
    brand?: string;
    barcode?: string;
    offProductId?: string;
    servingSize: number;
    servingUnit: string;
    calories: number;
    protein?: number;
    carbs?: number;
    fat?: number;
    fiber?: number;
    sugar?: number;
    sodium?: number;
    saturatedFat?: number;
    isManual?: boolean;
  },
): Promise<FoodLogEntry> {
  const log = await prisma.foodLog.create({
    data: {
      userId,
      date: new Date(entry.date + "T00:00:00Z"),
      meal: entry.meal,
      name: entry.name,
      brand: entry.brand ?? null,
      barcode: entry.barcode ?? null,
      offProductId: entry.offProductId ?? null,
      servingSize: entry.servingSize,
      servingUnit: entry.servingUnit,
      calories: entry.calories,
      protein: entry.protein ?? null,
      carbs: entry.carbs ?? null,
      fat: entry.fat ?? null,
      fiber: entry.fiber ?? null,
      sugar: entry.sugar ?? null,
      sodium: entry.sodium ?? null,
      saturatedFat: entry.saturatedFat ?? null,
      isManual: entry.isManual ?? false,
    },
  });
  return formatLogEntry(log);
}

export async function deleteFoodLog(
  userId: string,
  logId: string,
): Promise<boolean> {
  const log = await prisma.foodLog.findFirst({
    where: { id: logId, userId },
  });
  if (!log) return false;
  await prisma.foodLog.delete({ where: { id: logId } });
  return true;
}

export async function updateFoodLog(
  userId: string,
  logId: string,
  data: {
    servingSize?: number;
    meal?: string;
    calories?: number;
    protein?: number;
    carbs?: number;
    fat?: number;
    fiber?: number;
    sugar?: number;
    sodium?: number;
    saturatedFat?: number;
  },
): Promise<FoodLogEntry | null> {
  const existing = await prisma.foodLog.findFirst({
    where: { id: logId, userId },
  });
  if (!existing) return null;

  const updated = await prisma.foodLog.update({
    where: { id: logId },
    data: data as any,
  });
  return formatLogEntry(updated);
}

// ═══════════════════════════════════════════════════════════════
// DAILY SUMMARY
// ═══════════════════════════════════════════════════════════════

export async function getDailySummary(
  userId: string,
  dateStr: string,
): Promise<DailySummary> {
  const date = new Date(dateStr + "T00:00:00Z");
  const nextDate = new Date(date);
  nextDate.setDate(nextDate.getDate() + 1);

  const logs = await prisma.foodLog.findMany({
    where: { userId, date },
    orderBy: { createdAt: "asc" },
  });

  const goal = await getNutritionGoal(userId);
  const caloriesBurned = await getCaloriesBurnedOnDate(userId, date, nextDate);

  const entries = logs.map(formatLogEntry);

  // Group by meal
  const mealOrder = ["breakfast", "lunch", "dinner", "snack"];
  const mealMap = new Map<string, FoodLogEntry[]>();
  for (const e of entries) {
    if (!mealMap.has(e.meal)) mealMap.set(e.meal, []);
    mealMap.get(e.meal)!.push(e);
  }

  const meals: MealBreakdown[] = mealOrder
    .filter((m) => mealMap.has(m))
    .map((m) => ({
      meal: m,
      entries: mealMap.get(m)!,
      totals: sumMacros(mealMap.get(m)!),
    }));

  const totals = sumMacros(entries);
  const netCalories = totals.calories - caloriesBurned;
  const goalDelta = goal ? totals.calories - goal.dailyCalorieTarget : null;

  return {
    date: dateStr,
    meals,
    totals,
    goal,
    caloriesBurned,
    netCalories,
    goalDelta,
  };
}

// ═══════════════════════════════════════════════════════════════
// WEEKLY SUMMARY
// ═══════════════════════════════════════════════════════════════

export async function getWeeklySummary(
  userId: string,
  refDateStr?: string,
): Promise<WeeklyNutritionSummary> {
  // Get the Monday of the current or specified week
  const ref = refDateStr ? new Date(refDateStr + "T00:00:00Z") : new Date();
  const dayOfWeek = ref.getUTCDay(); // 0=Sun
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(ref);
  monday.setUTCDate(monday.getUTCDate() + mondayOffset);
  monday.setUTCHours(0, 0, 0, 0);

  const sunday = new Date(monday);
  sunday.setUTCDate(sunday.getUTCDate() + 7);

  const logs = await prisma.foodLog.findMany({
    where: {
      userId,
      date: { gte: monday, lt: sunday },
    },
    orderBy: { date: "asc" },
  });

  const goal = await getNutritionGoal(userId);

  // Build daily breakdown
  const days: WeeklyNutritionSummary["days"] = [];
  let totalConsumed = 0;
  let totalBurned = 0;
  let totalProtein = 0;
  let totalCarbs = 0;
  let totalFat = 0;
  let totalFiber = 0;
  let daysLogged = 0;
  let goalDiffSum = 0;
  let goalDiffCount = 0;

  for (let i = 0; i < 7; i++) {
    const dayDate = new Date(monday);
    dayDate.setUTCDate(dayDate.getUTCDate() + i);
    const dayStr = dayDate.toISOString().slice(0, 10);

    const dayLogs = logs.filter(
      (l) => l.date.toISOString().slice(0, 10) === dayStr,
    );
    const dayEntries = dayLogs.map(formatLogEntry);
    const dayTotals = sumMacros(dayEntries);

    const nextDay = new Date(dayDate);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    const burned = await getCaloriesBurnedOnDate(userId, dayDate, nextDay);

    const logged = dayLogs.length > 0;
    if (logged) daysLogged++;

    totalConsumed += dayTotals.calories;
    totalBurned += burned;
    totalProtein += dayTotals.protein;
    totalCarbs += dayTotals.carbs;
    totalFat += dayTotals.fat;
    totalFiber += dayTotals.fiber;

    if (logged && goal) {
      goalDiffSum += Math.abs(dayTotals.calories - goal.dailyCalorieTarget);
      goalDiffCount++;
    }

    days.push({
      date: dayStr,
      calories: dayTotals.calories,
      protein: dayTotals.protein,
      carbs: dayTotals.carbs,
      fat: dayTotals.fat,
      caloriesBurned: burned,
      netCalories: dayTotals.calories - burned,
      logged,
    });
  }

  const loggedDaysForAvg = Math.max(daysLogged, 1);

  // Goal adherence: 100% means perfect, lower means further off
  let goalAdherence: number | null = null;
  if (goal && goalDiffCount > 0) {
    const avgDiff = goalDiffSum / goalDiffCount;
    goalAdherence = Math.max(
      0,
      Math.round((1 - avgDiff / goal.dailyCalorieTarget) * 100),
    );
  }

  return {
    weekStart: monday.toISOString().slice(0, 10),
    weekEnd: new Date(sunday.getTime() - 86400000).toISOString().slice(0, 10),
    days,
    avgCalories: Math.round(totalConsumed / loggedDaysForAvg),
    avgProtein: Math.round(totalProtein / loggedDaysForAvg),
    avgCarbs: Math.round(totalCarbs / loggedDaysForAvg),
    avgFat: Math.round(totalFat / loggedDaysForAvg),
    avgFiber: Math.round(totalFiber / loggedDaysForAvg),
    totalCaloriesBurned: totalBurned,
    totalCaloriesConsumed: totalConsumed,
    netWeeklyCalories: totalConsumed - totalBurned,
    daysLogged,
    compliancePct: Math.round((daysLogged / 7) * 100),
    goalAdherence,
  };
}

// ═══════════════════════════════════════════════════════════════
// NUTRITION DASHBOARD
// ═══════════════════════════════════════════════════════════════

export async function getNutritionDashboard(
  userId: string,
): Promise<NutritionDashboard> {
  const todayStr = new Date().toISOString().slice(0, 10);
  const goal = await getNutritionGoal(userId);
  const today = await getDailySummary(userId, todayStr);
  const weekSummary = await getWeeklySummary(userId);

  // Recent logs (last 10)
  const recentRaw = await prisma.foodLog.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 10,
  });
  const recentLogs = recentRaw.map(formatLogEntry);

  // Streak: consecutive days with logged food ending today or yesterday
  const streakDays = await computeLoggingStreak(userId);

  return {
    goal,
    today,
    weekSummary,
    recentLogs,
    streakDays,
  };
}

// ═══════════════════════════════════════════════════════════════
// COACHING INTEGRATION HELPERS
// ═══════════════════════════════════════════════════════════════

export interface NutritionCoachingContext {
  hasGoal: boolean;
  goal: string | null;
  dailyCalorieTarget: number | null;
  todayCalories: number;
  todayProtein: number;
  todayCarbs: number;
  todayFat: number;
  todayCaloriesBurned: number;
  todayNetCalories: number;
  todayGoalDelta: number | null;
  weekAvgCalories: number;
  weekCompliancePct: number;
  weekGoalAdherence: number | null;
  loggingStreakDays: number;
  daysLogged: number;
}

export async function getNutritionCoachingContext(
  userId: string,
): Promise<NutritionCoachingContext> {
  const todayStr = new Date().toISOString().slice(0, 10);
  const goal = await getNutritionGoal(userId);
  const today = await getDailySummary(userId, todayStr);
  const week = await getWeeklySummary(userId);
  const streak = await computeLoggingStreak(userId);

  return {
    hasGoal: !!goal,
    goal: goal?.goal ?? null,
    dailyCalorieTarget: goal?.dailyCalorieTarget ?? null,
    todayCalories: today.totals.calories,
    todayProtein: today.totals.protein,
    todayCarbs: today.totals.carbs,
    todayFat: today.totals.fat,
    todayCaloriesBurned: today.caloriesBurned,
    todayNetCalories: today.netCalories,
    todayGoalDelta: today.goalDelta,
    weekAvgCalories: week.avgCalories,
    weekCompliancePct: week.compliancePct,
    weekGoalAdherence: week.goalAdherence,
    loggingStreakDays: streak,
    daysLogged: week.daysLogged,
  };
}

// ═══════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════

function formatLogEntry(log: any): FoodLogEntry {
  return {
    id: log.id,
    date:
      log.date instanceof Date
        ? log.date.toISOString().slice(0, 10)
        : String(log.date).slice(0, 10),
    meal: log.meal,
    name: log.name,
    brand: log.brand,
    barcode: log.barcode,
    servingSize: log.servingSize,
    servingUnit: log.servingUnit,
    calories: log.calories,
    protein: log.protein,
    carbs: log.carbs,
    fat: log.fat,
    fiber: log.fiber,
    sugar: log.sugar,
    sodium: log.sodium,
    saturatedFat: log.saturatedFat,
    isManual: log.isManual,
    createdAt: log.createdAt?.toISOString?.() ?? log.createdAt,
  };
}

function sumMacros(entries: FoodLogEntry[]): MacroTotals {
  return {
    calories: Math.round(entries.reduce((s, e) => s + e.calories, 0)),
    protein: Math.round(entries.reduce((s, e) => s + (e.protein ?? 0), 0)),
    carbs: Math.round(entries.reduce((s, e) => s + (e.carbs ?? 0), 0)),
    fat: Math.round(entries.reduce((s, e) => s + (e.fat ?? 0), 0)),
    fiber: Math.round(entries.reduce((s, e) => s + (e.fiber ?? 0), 0)),
    sugar: Math.round(entries.reduce((s, e) => s + (e.sugar ?? 0), 0)),
    sodium: Math.round(entries.reduce((s, e) => s + (e.sodium ?? 0), 0)),
    saturatedFat: Math.round(
      entries.reduce((s, e) => s + (e.saturatedFat ?? 0), 0),
    ),
  };
}

async function getCaloriesBurnedOnDate(
  userId: string,
  dateStart: Date,
  dateEnd: Date,
): Promise<number> {
  // Sum calories from Strava activities on this date
  const activities = await prisma.stravaActivity.findMany({
    where: {
      userId,
      startDate: { gte: dateStart, lt: dateEnd },
    },
    select: { calories: true, kilojoules: true, movingTime: true },
  });

  let total = 0;
  for (const a of activities) {
    if (a.calories && a.calories > 0) {
      total += a.calories;
    } else if (a.kilojoules && a.kilojoules > 0) {
      // Convert kJ to kcal (1 kJ ≈ 0.239 kcal)
      // But cycling efficiency is ~25%, so actual cal burned ≈ kJ * 4 * 0.239
      // Strava's kilojoules is work output; total metabolic cost ≈ kJ / 0.25
      // Then convert to kcal: (kJ / 0.25) * 0.239 ≈ kJ * 0.956
      total += Math.round(a.kilojoules * 0.956);
    } else {
      // Rough estimate from duration: ~8 kcal/min for moderate cycling
      const minutes = (a.movingTime ?? 0) / 60;
      total += Math.round(minutes * 8);
    }
  }

  return total;
}

async function computeLoggingStreak(userId: string): Promise<number> {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const checkDate = new Date(today);
    checkDate.setUTCDate(checkDate.getUTCDate() - i);

    const count = await prisma.foodLog.count({
      where: { userId, date: checkDate },
    });

    if (count > 0) {
      streak++;
    } else if (i === 0) {
      // Today has no logs yet — that's ok, check from yesterday
      continue;
    } else {
      break;
    }
  }

  return streak;
}
