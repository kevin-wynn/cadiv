import { prisma } from "../lib/db.js";

// ---- Types ----

export interface Insight {
  id: string;
  category:
    | "load"
    | "consistency"
    | "intensity"
    | "recovery"
    | "milestone"
    | "trend";
  priority: "high" | "medium" | "low";
  icon: string; // SVG path name or emoji identifier
  title: string;
  body: string;
  metric?: string; // optional highlight value
}

export interface TrainingLoad {
  date: string; // ISO date
  tss: number;
  ctl: number; // chronic training load (fitness)
  atl: number; // acute training load (fatigue)
  tsb: number; // training stress balance (form)
}

export interface ZoneDistribution {
  recovery: number; // % ride-avg IF < 0.50
  endurance: number; // % ride-avg IF 0.50-0.65
  tempo: number; // % ride-avg IF 0.65-0.80
  threshold: number; // % ride-avg IF 0.80-0.93
  vo2max: number; // % ride-avg IF > 0.93
  totalClassified: number;
}

export interface Recommendation {
  id: string;
  type: "ride" | "rest" | "focus" | "warning";
  title: string;
  body: string;
  priority: number; // 1 = most important
}

export interface WeekSummary {
  weekStart: string; // ISO date
  rides: number;
  hours: number;
  distanceMiles: number;
  elevationFt: number;
  tss: number;
  avgPower: number | null;
}

export interface TrainingProfile {
  estimatedFtp: number | null;
  fitnessScore: number; // CTL
  fatigueScore: number; // ATL
  formScore: number; // TSB
  weeklyHours: number;
  weeklyDistance: number; // meters
  weeklyElevation: number; // meters
  consistencyScore: number; // 0-100
  restDaysSinceLastRide: number;
  consecutiveRideDays: number;
  totalRides: number;
  loadTrend: TrainingLoad[];
  insights: Insight[];

  // Enhanced fields
  fitnessTrend: "building" | "maintaining" | "declining" | "unknown";
  recoveryStatus: "fresh" | "recovered" | "trained" | "tired" | "fatigued";
  zoneDistribution: ZoneDistribution;
  recommendations: Recommendation[];
  weeklyProgression: WeekSummary[];
  trainingAgeDays: number;
  totalDistanceMiles: number;
  totalElevationFt: number;
  totalHours: number;
  avgRideDurationMin: number;
  longestRecentRideMiles: number;
  bestRecentPower: number | null;
  weeklyLoadRampPct: number | null; // % change week-over-week TSS
  avgHrEfficiency: number | null; // watts per bpm (recent)
  peakHrEfficiency: number | null;
}

// ---- Activity shape (provider-agnostic) ----
// We query from strava_activities now but this interface works for any provider

interface ActivityRecord {
  distance: number; // meters
  movingTime: number; // seconds
  totalElevationGain: number;
  averageWatts: number | null;
  weightedAverageWatts: number | null;
  maxWatts: number | null;
  averageHeartrate: number | null;
  maxHeartrate: number | null;
  kilojoules: number | null;
  sufferScore: number | null;
  startDate: Date;
  sportType: string;
  trainer: boolean;
}

// ---- Helpers ----

function daysBetween(a: Date, b: Date): number {
  return Math.abs(Math.floor((a.getTime() - b.getTime()) / 86400000));
}

function dateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function startOfDay(d: Date): Date {
  const r = new Date(d);
  r.setHours(0, 0, 0, 0);
  return r;
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

// ---- FTP Estimation ----
// Estimate FTP from best normalized power efforts
// Rule of thumb: FTP ≈ best 20-min NP × 0.95, but we only have ride-level NP
// So we use the best ride-level NP as a conservative proxy

export function estimateFtp(activities: ActivityRecord[]): number | null {
  const withPower = activities
    .filter((a) => a.weightedAverageWatts || a.averageWatts)
    .filter((a) => a.movingTime >= 1200); // at least 20 min

  if (withPower.length === 0) return null;

  // Best NP from rides 20min-2hr (most likely to reflect threshold)
  const thresholdRides = withPower.filter(
    (a) => a.movingTime >= 1200 && a.movingTime <= 7200,
  );

  if (thresholdRides.length === 0) {
    // Fall back to best NP from any ride
    const best = Math.max(
      ...withPower.map((a) => a.weightedAverageWatts ?? a.averageWatts ?? 0),
    );
    return Math.round(best * 0.9); // conservative estimate
  }

  const bestNp = Math.max(
    ...thresholdRides.map((a) => a.weightedAverageWatts ?? a.averageWatts ?? 0),
  );

  return Math.round(bestNp * 0.95);
}

// ---- TSS Estimation ----
// TSS = (duration_sec × NP × IF) / (FTP × 3600) × 100
// IF = NP / FTP

function estimateTss(activity: ActivityRecord, ftp: number | null): number {
  if (!ftp || ftp <= 0) {
    // Without power data, estimate from duration + suffer score
    // Rough heuristic: 1 hour easy = ~50 TSS, 1 hour hard = ~100 TSS
    const hours = activity.movingTime / 3600;
    if (activity.sufferScore) {
      return Math.round(activity.sufferScore * 0.8);
    }
    // Default to moderate intensity estimate
    return Math.round(hours * 60);
  }

  const np = activity.weightedAverageWatts ?? activity.averageWatts ?? 0;
  if (np <= 0) {
    const hours = activity.movingTime / 3600;
    return Math.round(hours * 50);
  }

  const intensityFactor = np / ftp;
  const tss =
    ((activity.movingTime * np * intensityFactor) / (ftp * 3600)) * 100;
  return Math.round(Math.min(tss, 500)); // cap at 500
}

// ---- Training Load Model (PMC) ----
// Exponentially weighted moving average of daily TSS

function computeLoadCurve(
  activities: ActivityRecord[],
  ftp: number | null,
  daysBack: number = 90,
): TrainingLoad[] {
  const now = startOfDay(new Date());
  const start = addDays(now, -daysBack);

  // Build daily TSS map
  const dailyTss: Record<string, number> = {};
  for (const a of activities) {
    const key = dateKey(a.startDate);
    const tss = estimateTss(a, ftp);
    dailyTss[key] = (dailyTss[key] ?? 0) + tss;
  }

  // Compute CTL/ATL/TSB using exponential decay
  const ctlDecay = 1 - Math.exp(-1 / 42); // 42-day time constant
  const atlDecay = 1 - Math.exp(-1 / 7); // 7-day time constant

  let ctl = 0;
  let atl = 0;
  const curve: TrainingLoad[] = [];

  for (let d = addDays(start, -60); d <= now; d = addDays(d, 1)) {
    const key = dateKey(d);
    const tss = dailyTss[key] ?? 0;

    ctl = ctl + ctlDecay * (tss - ctl);
    atl = atl + atlDecay * (tss - atl);

    if (d >= start) {
      curve.push({
        date: key,
        tss,
        ctl: Math.round(ctl * 10) / 10,
        atl: Math.round(atl * 10) / 10,
        tsb: Math.round((ctl - atl) * 10) / 10,
      });
    }
  }

  return curve;
}

// ---- Insight Generation ----

function generateInsights(
  activities: ActivityRecord[],
  ftp: number | null,
  loadCurve: TrainingLoad[],
): Insight[] {
  const insights: Insight[] = [];
  const now = new Date();
  const today = startOfDay(now);

  if (activities.length === 0) {
    insights.push({
      id: "no-data",
      category: "consistency",
      priority: "high",
      icon: "info",
      title: "Import your rides",
      body: "Connect a data source and import your activities to start getting training insights.",
    });
    return insights;
  }

  // Sort activities newest first
  const sorted = [...activities].sort(
    (a, b) => b.startDate.getTime() - a.startDate.getTime(),
  );

  const lastRide = sorted[0];
  const daysSinceRide = daysBetween(today, startOfDay(lastRide.startDate));

  // ---- Recent period activities ----
  const last7 = sorted.filter(
    (a) => daysBetween(today, startOfDay(a.startDate)) < 7,
  );
  const last14 = sorted.filter(
    (a) => daysBetween(today, startOfDay(a.startDate)) < 14,
  );
  const last28 = sorted.filter(
    (a) => daysBetween(today, startOfDay(a.startDate)) < 28,
  );
  const prev7 = sorted.filter((a) => {
    const d = daysBetween(today, startOfDay(a.startDate));
    return d >= 7 && d < 14;
  });
  const prev28 = sorted.filter((a) => {
    const d = daysBetween(today, startOfDay(a.startDate));
    return d >= 28 && d < 56;
  });

  // ---- Current PMC state ----
  const latestLoad =
    loadCurve.length > 0 ? loadCurve[loadCurve.length - 1] : null;

  // ---- 1. CONSISTENCY ----

  // Riding streak
  const rideDates = new Set(sorted.map((a) => dateKey(a.startDate)));
  let streak = 0;
  for (let d = addDays(today, -1); ; d = addDays(d, -1)) {
    if (rideDates.has(dateKey(d))) streak++;
    else break;
  }
  if (rideDates.has(dateKey(today))) streak++;

  if (streak >= 5) {
    insights.push({
      id: "streak-long",
      category: "recovery",
      priority: "high",
      icon: "alert",
      title: `${streak}-day riding streak`,
      body: "You've been riding every day. Consider a rest day to allow adaptation — that's when fitness actually improves.",
      metric: `${streak} days`,
    });
  } else if (streak >= 3) {
    insights.push({
      id: "streak-good",
      category: "consistency",
      priority: "low",
      icon: "flame",
      title: `${streak}-day riding streak`,
      body: "Solid consistency. Keep balancing hard efforts with easy recovery rides.",
      metric: `${streak} days`,
    });
  }

  // Days off warning
  if (daysSinceRide >= 4 && daysSinceRide < 7) {
    insights.push({
      id: "days-off",
      category: "consistency",
      priority: "medium",
      icon: "clock",
      title: `${daysSinceRide} days since your last ride`,
      body: "Extended time off leads to detraining. Even a short easy spin helps maintain fitness.",
      metric: `${daysSinceRide}d off`,
    });
  } else if (daysSinceRide >= 7) {
    insights.push({
      id: "days-off-long",
      category: "consistency",
      priority: "high",
      icon: "alert",
      title: `${daysSinceRide} days since your last ride`,
      body: "Research shows that VO2max begins declining after ~7 days of inactivity. A few short sessions can reverse the trend.",
      metric: `${daysSinceRide}d off`,
    });
  }

  // Weekly ride count trend
  const thisWeekRides = last7.length;
  const lastWeekRides = prev7.length;
  if (thisWeekRides > 0 && lastWeekRides > 0) {
    if (thisWeekRides >= lastWeekRides + 2) {
      insights.push({
        id: "freq-spike",
        category: "load",
        priority: "medium",
        icon: "trending-up",
        title: "Training frequency up",
        body: `You've ridden ${thisWeekRides}× this week vs ${lastWeekRides}× last week. Good if intentional, but watch for fatigue accumulation.`,
        metric: `${thisWeekRides}× this week`,
      });
    }
  }

  // Consistency score (rides per week over last 4 weeks)
  const weeksWithRides = [0, 1, 2, 3].filter((w) => {
    return sorted.some((a) => {
      const d = daysBetween(today, startOfDay(a.startDate));
      return d >= w * 7 && d < (w + 1) * 7;
    });
  }).length;

  if (weeksWithRides === 4) {
    insights.push({
      id: "consistency-4wk",
      category: "consistency",
      priority: "low",
      icon: "check",
      title: "4 weeks of consistent training",
      body: "Consistency is the #1 predictor of improvement. You've trained every week for a month — the foundation is solid.",
      metric: "4/4 weeks",
    });
  }

  // ---- 2. TRAINING LOAD ----

  // Weekly volume change
  const thisWeekDist = last7.reduce((s, a) => s + a.distance, 0);
  const lastWeekDist = prev7.reduce((s, a) => s + a.distance, 0);
  if (lastWeekDist > 0 && thisWeekDist > 0) {
    const pctChange = ((thisWeekDist - lastWeekDist) / lastWeekDist) * 100;
    if (pctChange > 30) {
      insights.push({
        id: "volume-spike",
        category: "load",
        priority: "high",
        icon: "alert",
        title: "Volume spike detected",
        body: `Training volume is up ${Math.round(pctChange)}% vs last week. The 10% rule suggests increasing weekly load by no more than 10% to avoid overuse injuries.`,
        metric: `+${Math.round(pctChange)}%`,
      });
    } else if (pctChange > 10) {
      insights.push({
        id: "volume-up",
        category: "load",
        priority: "low",
        icon: "trending-up",
        title: "Progressive overload",
        body: `Volume is up ${Math.round(pctChange)}% week-over-week — solid progressive overload within safe bounds.`,
        metric: `+${Math.round(pctChange)}%`,
      });
    } else if (pctChange < -30) {
      insights.push({
        id: "volume-drop",
        category: "load",
        priority: "medium",
        icon: "trending-down",
        title: "Significant volume drop",
        body: `Volume is down ${Math.abs(Math.round(pctChange))}% from last week. If intentional (recovery week), that's smart periodization. Otherwise, try to stay consistent.`,
        metric: `${Math.round(pctChange)}%`,
      });
    }
  }

  // Monthly load comparison
  const thisMonthDist = last28.reduce((s, a) => s + a.distance, 0);
  const lastMonthDist = prev28.reduce((s, a) => s + a.distance, 0);
  if (lastMonthDist > 0 && thisMonthDist > 0) {
    const pctChange = ((thisMonthDist - lastMonthDist) / lastMonthDist) * 100;
    if (pctChange > 20) {
      insights.push({
        id: "monthly-up",
        category: "trend",
        priority: "medium",
        icon: "trending-up",
        title: "Monthly volume trending up",
        body: `You've ridden ${Math.round(pctChange)}% more distance this month compared to the previous month. Training load is building.`,
        metric: `+${Math.round(pctChange)}%`,
      });
    }
  }

  // ---- 3. FITNESS / FORM (PMC) ----

  if (latestLoad) {
    // Form status
    if (latestLoad.tsb > 15) {
      insights.push({
        id: "form-fresh",
        category: "recovery",
        priority: "medium",
        icon: "zap",
        title: "You're fresh",
        body: `Training stress balance is +${latestLoad.tsb.toFixed(0)} — you're well-rested. Great day for a hard effort or race. But too much rest erodes fitness.`,
        metric: `TSB +${latestLoad.tsb.toFixed(0)}`,
      });
    } else if (latestLoad.tsb < -20) {
      insights.push({
        id: "form-fatigued",
        category: "recovery",
        priority: "high",
        icon: "alert",
        title: "Accumulated fatigue",
        body: `Training stress balance is ${latestLoad.tsb.toFixed(0)} — you're carrying significant fatigue. Consider an easy day or rest day to avoid overreaching.`,
        metric: `TSB ${latestLoad.tsb.toFixed(0)}`,
      });
    } else if (latestLoad.tsb >= -5 && latestLoad.tsb <= 5) {
      insights.push({
        id: "form-neutral",
        category: "load",
        priority: "low",
        icon: "check",
        title: "Balanced training load",
        body: "Your fatigue and fitness are well-balanced. You can push harder to build fitness or maintain this steady state.",
        metric: `TSB ${latestLoad.tsb > 0 ? "+" : ""}${latestLoad.tsb.toFixed(0)}`,
      });
    }

    // Fitness trend
    if (loadCurve.length >= 14) {
      const twoWeeksAgo = loadCurve[loadCurve.length - 14];
      const ctlChange = latestLoad.ctl - twoWeeksAgo.ctl;
      if (ctlChange > 3) {
        insights.push({
          id: "fitness-up",
          category: "trend",
          priority: "medium",
          icon: "trending-up",
          title: "Fitness is building",
          body: `Your chronic training load has increased by ${ctlChange.toFixed(1)} points over the last 2 weeks. Keep the consistency going.`,
          metric: `CTL ${latestLoad.ctl.toFixed(0)}`,
        });
      } else if (ctlChange < -5) {
        insights.push({
          id: "fitness-down",
          category: "trend",
          priority: "medium",
          icon: "trending-down",
          title: "Fitness declining",
          body: `Your chronic training load has dropped ${Math.abs(ctlChange).toFixed(1)} points in 2 weeks. Increase training frequency or duration to reverse the trend.`,
          metric: `CTL ${latestLoad.ctl.toFixed(0)}`,
        });
      }
    }
  }

  // ---- 4. INTENSITY ----

  if (ftp && ftp > 0) {
    const recentWithPower = last28.filter(
      (a) => a.weightedAverageWatts || a.averageWatts,
    );

    if (recentWithPower.length >= 3) {
      // Classify intensity: easy < 0.75 IF, moderate 0.75-0.9 IF, hard > 0.9 IF
      let easy = 0,
        moderate = 0,
        hard = 0;
      for (const a of recentWithPower) {
        const np = a.weightedAverageWatts ?? a.averageWatts ?? 0;
        const iif = np / ftp;
        if (iif < 0.75) easy++;
        else if (iif < 0.9) moderate++;
        else hard++;
      }

      const total = easy + moderate + hard;
      const easyPct = Math.round((easy / total) * 100);
      const hardPct = Math.round(((moderate + hard) / total) * 100);

      if (easyPct < 60) {
        insights.push({
          id: "polarize",
          category: "intensity",
          priority: "high",
          icon: "target",
          title: "Too much intensity",
          body: `Only ${easyPct}% of your rides are easy (Zone 1-2). Research strongly supports an 80/20 split — most training should be at low intensity with focused hard sessions.`,
          metric: `${easyPct}% easy`,
        });
      } else if (easyPct >= 75 && easyPct <= 85) {
        insights.push({
          id: "polarize-good",
          category: "intensity",
          priority: "low",
          icon: "check",
          title: "Good intensity distribution",
          body: `${easyPct}% easy / ${hardPct}% moderate-hard — this aligns well with the 80/20 polarized training model proven across endurance sports.`,
          metric: `${easyPct}/${hardPct}`,
        });
      } else if (hardPct < 10 && total >= 4) {
        insights.push({
          id: "too-easy",
          category: "intensity",
          priority: "medium",
          icon: "info",
          title: "Consider adding intensity",
          body: "All your recent rides are easy. While base training is valuable, 1-2 hard sessions per week stimulate different energy systems and accelerate adaptation.",
          metric: `${hardPct}% hard`,
        });
      }
    }
  }

  // ---- 5. POWER TRENDS ----

  const recentPower = last28
    .filter((a) => a.averageWatts)
    .map((a) => a.averageWatts!);
  const olderPower = prev28
    .filter((a) => a.averageWatts)
    .map((a) => a.averageWatts!);

  if (recentPower.length >= 2 && olderPower.length >= 2) {
    const recentAvg =
      recentPower.reduce((s, v) => s + v, 0) / recentPower.length;
    const olderAvg = olderPower.reduce((s, v) => s + v, 0) / olderPower.length;
    const pctChange = ((recentAvg - olderAvg) / olderAvg) * 100;

    if (pctChange > 5) {
      insights.push({
        id: "power-up",
        category: "trend",
        priority: "medium",
        icon: "zap",
        title: "Power is trending up",
        body: `Average power has increased ${Math.round(pctChange)}% over the last month. Your training is paying off.`,
        metric: `+${Math.round(pctChange)}%`,
      });
    } else if (pctChange < -8) {
      insights.push({
        id: "power-down",
        category: "trend",
        priority: "medium",
        icon: "trending-down",
        title: "Power trending down",
        body: `Average power has decreased ${Math.abs(Math.round(pctChange))}% compared to last month. This could indicate fatigue, detraining, or a shift toward more endurance riding.`,
        metric: `${Math.round(pctChange)}%`,
      });
    }
  }

  // ---- 6. MILESTONES ----

  const totalDist = activities.reduce((s, a) => s + a.distance, 0);
  const totalMiles = totalDist / 1609.344;
  const milestones = [10000, 5000, 2500, 1000, 500];
  for (const m of milestones) {
    if (totalMiles >= m) {
      insights.push({
        id: `milestone-${m}mi`,
        category: "milestone",
        priority: "low",
        icon: "trophy",
        title: `${m.toLocaleString()}-mile club`,
        body: `You've logged ${Math.round(totalMiles).toLocaleString()} total miles. That's serious commitment.`,
        metric: `${Math.round(totalMiles).toLocaleString()} mi`,
      });
      break; // only show highest milestone
    }
  }

  // ---- 7. RECOVERY ----

  // Hard days in a row
  if (ftp && ftp > 0) {
    let hardStreak = 0;
    for (let d = addDays(today, 0); hardStreak < 10; d = addDays(d, -1)) {
      const dayActivities = sorted.filter(
        (a) => dateKey(a.startDate) === dateKey(d),
      );
      const isHard = dayActivities.some((a) => {
        const np = a.weightedAverageWatts ?? a.averageWatts ?? 0;
        return np / ftp > 0.8;
      });
      if (isHard) hardStreak++;
      else break;
    }

    if (hardStreak >= 3) {
      insights.push({
        id: "hard-streak",
        category: "recovery",
        priority: "high",
        icon: "alert",
        title: `${hardStreak} hard days in a row`,
        body: "Consecutive hard efforts without recovery increase injury and overtraining risk. Plan an easy day or complete rest.",
        metric: `${hardStreak} hard days`,
      });
    }
  }

  // Sort by priority
  const priorityOrder: Record<string, number> = { high: 0, medium: 1, low: 2 };
  insights.sort(
    (a, b) => priorityOrder[a.priority] - priorityOrder[b.priority],
  );

  return insights;
}

// ---- Main entry point ----

// ---- Per-Activity Insights ----

export interface ActivityInsight {
  id: string;
  type: "positive" | "neutral" | "improvement";
  title: string;
  body: string;
  metric?: string;
}

interface ActivityWithContext {
  id: string;
  distance: number;
  movingTime: number;
  elapsedTime: number;
  totalElevationGain: number;
  averageWatts: number | null;
  weightedAverageWatts: number | null;
  maxWatts: number | null;
  averageHeartrate: number | null;
  maxHeartrate: number | null;
  averageCadence: number | null;
  averageSpeed: number;
  maxSpeed: number;
  kilojoules: number | null;
  sufferScore: number | null;
  startDate: Date;
  sportType: string;
  trainer: boolean;
  prCount: number;
  achievementCount: number;
}

// ---- Personality voice helper ----
// Returns the text variant matching the user's selected coach personality.
// Falls back to "balanced" if personality is unknown or key is missing.
type PersonalityKey =
  | "chill"
  | "balanced"
  | "tough_love"
  | "drill_sergeant"
  | "science_nerd";

function voiced(
  personality: string,
  variants: Record<PersonalityKey, string>,
): string {
  return variants[personality as PersonalityKey] ?? variants.balanced;
}

export function computeActivityInsights(
  activity: ActivityWithContext,
  recentActivities: ActivityWithContext[],
  ftp: number | null,
  personality: string = "balanced",
): ActivityInsight[] {
  const insights: ActivityInsight[] = [];
  const hours = activity.movingTime / 3600;

  // ---- Intensity classification ----
  if (
    ftp &&
    ftp > 0 &&
    (activity.weightedAverageWatts || activity.averageWatts)
  ) {
    const np = activity.weightedAverageWatts ?? activity.averageWatts ?? 0;
    const intensityFactor = np / ftp;
    const tss =
      ((activity.movingTime * np * intensityFactor) / (ftp * 3600)) * 100;

    if (intensityFactor < 0.55 && hours >= 0.5) {
      insights.push({
        id: "zone-recovery",
        type: "neutral",
        title: "Recovery ride",
        body: voiced(personality, {
          chill: `IF ${intensityFactor.toFixed(2)} — nice and easy, exactly what you needed. Recovery rides like this are underrated.`,
          balanced: `IF of ${intensityFactor.toFixed(2)} — this was a true recovery effort. Good for active rest between hard sessions.`,
          tough_love: `IF ${intensityFactor.toFixed(2)} — you kept it honest and easy. That takes discipline. Don't let anyone tell you recovery rides are wasted time.`,
          drill_sergeant: `IF ${intensityFactor.toFixed(2)} — recovery zone. You followed orders and kept the intensity down. Good. That's how you come back stronger tomorrow.`,
          science_nerd: `IF ${intensityFactor.toFixed(2)} — well below the 0.55 threshold, placing this firmly in Zone 1 recovery. Active recovery promotes parasympathetic tone and glycogen resynthesis without adding training stress.`,
        }),
        metric: `IF ${intensityFactor.toFixed(2)}`,
      });
    } else if (intensityFactor >= 0.55 && intensityFactor < 0.75) {
      insights.push({
        id: "zone-endurance",
        type: "positive",
        title: "Endurance zone",
        body: voiced(personality, {
          chill: `IF ${intensityFactor.toFixed(2)} — right in the Zone 2 sweet spot. This is the chill base-building stuff that makes everything else easier over time.`,
          balanced: `IF ${intensityFactor.toFixed(2)} — solidly in Zone 2. This is where aerobic base is built. The foundation of cycling fitness.`,
          tough_love: `IF ${intensityFactor.toFixed(2)} — Zone 2 work. Not glamorous, not flashy, but this is where real fitness is forged. Keep stacking these.`,
          drill_sergeant: `IF ${intensityFactor.toFixed(2)} — Zone 2, the engine room. Every hour here adds bricks to your aerobic foundation. No shortcuts, just work.`,
          science_nerd: `IF ${intensityFactor.toFixed(2)} — squarely in the Zone 2 aerobic development range (0.55–0.75). This intensity maximizes mitochondrial biogenesis and fat oxidation while keeping lactate below turnpoint. The foundation of endurance adaptation.`,
        }),
        metric: `IF ${intensityFactor.toFixed(2)}`,
      });
    } else if (intensityFactor >= 0.75 && intensityFactor < 0.9) {
      insights.push({
        id: "zone-tempo",
        type: "neutral",
        title: "Tempo/threshold effort",
        body: voiced(personality, {
          chill: `IF ${intensityFactor.toFixed(2)} — that was a solid push. These tempo efforts are great but they take a toll, so don't overdo them. Maybe 2-3 times a week max.`,
          balanced: `IF ${intensityFactor.toFixed(2)} — moderate-high intensity. Effective for threshold development but taxing on recovery. Limit these to 2-3× per week.`,
          tough_love: `IF ${intensityFactor.toFixed(2)} — you were working. Tempo and threshold efforts like this build your ceiling, but they also dig a hole. Cap it at 2-3 per week or you'll burn out.`,
          drill_sergeant: `IF ${intensityFactor.toFixed(2)} — tempo/threshold zone. This is where races are won. But exceed 2-3 sessions per week and you're writing checks your recovery can't cash.`,
          science_nerd: `IF ${intensityFactor.toFixed(2)} — this falls in the tempo-to-threshold range (0.75–0.90), stimulating lactate clearance capacity and muscular endurance. Per Seiler's polarized model, limit these "grey zone" efforts to 2-3×/week to avoid chronic glycogen depletion.`,
        }),
        metric: `IF ${intensityFactor.toFixed(2)}`,
      });
    } else if (intensityFactor >= 0.9) {
      insights.push({
        id: "zone-hard",
        type: "positive",
        title: "High-intensity effort",
        body: voiced(personality, {
          chill: `IF ${intensityFactor.toFixed(2)} — whoa, you went hard. Respect. Make sure you take it easy for a couple days after this one.`,
          balanced: `IF ${intensityFactor.toFixed(2)} — this was a hard effort. Ensure 48h+ recovery before your next intensity session.`,
          tough_love: `IF ${intensityFactor.toFixed(2)} — that was a proper hard effort. Now earn that work by recovering properly. No intensity for at least 48 hours.`,
          drill_sergeant: `IF ${intensityFactor.toFixed(2)} — maximum effort zone. Outstanding output. Recovery protocol is non-negotiable: 48h+ before any more intensity. That's an order.`,
          science_nerd: `IF ${intensityFactor.toFixed(2)} — above the 0.90 threshold indicating near-VO2max or supramaximal effort. This stimulus drives central cardiovascular adaptations but requires 48-72h for neuromuscular and glycogen recovery before the next high-intensity session.`,
        }),
        metric: `IF ${intensityFactor.toFixed(2)}`,
      });
    }

    // TSS load
    if (tss > 150) {
      insights.push({
        id: "tss-high",
        type: "improvement",
        title: "Very high training load",
        body: voiced(personality, {
          chill: `~${Math.round(tss)} TSS — big day. Your body's going to need some serious couch time after this one. Easy days ahead, friend.`,
          balanced: `Estimated TSS of ${Math.round(tss)} — this ride created significant fatigue. Plan easy days following big efforts like this.`,
          tough_love: `${Math.round(tss)} TSS — that's a massive load. I respect the effort, but if you don't follow this with easy days you're asking for trouble.`,
          drill_sergeant: `${Math.round(tss)} TSS — extreme training load. Mandatory recovery period follows. Easy spin or full rest for the next 48-72h. No exceptions.`,
          science_nerd: `Estimated TSS of ${Math.round(tss)} — exceeding the 150 TSS threshold significantly elevates acute training load (ATL). Expect 48-72h of supercompensation delay. Successive high-TSS days without recovery risk non-functional overreaching.`,
        }),
        metric: `${Math.round(tss)} TSS`,
      });
    } else if (tss > 0) {
      insights.push({
        id: "tss-value",
        type: "neutral",
        title: "Training stress",
        body: voiced(personality, {
          chill: `About ${Math.round(tss)} TSS for this ride. Solid contribution to the week.`,
          balanced: `Estimated ${Math.round(tss)} TSS for this ride.`,
          tough_love: `${Math.round(tss)} TSS logged. Every point counts.`,
          drill_sergeant: `${Math.round(tss)} TSS — noted and tracked.`,
          science_nerd: `Estimated ${Math.round(tss)} TSS (Training Stress Score = duration × IF² × 100). This factors into your chronic training load calculations.`,
        }),
        metric: `${Math.round(tss)} TSS`,
      });
    }
  }

  // ---- Power vs recent average ----
  if (activity.averageWatts) {
    const recentWithPower = recentActivities
      .filter((a) => a.id !== activity.id && a.averageWatts)
      .slice(0, 20);

    if (recentWithPower.length >= 3) {
      const recentAvgPower =
        recentWithPower.reduce((s, a) => s + (a.averageWatts ?? 0), 0) /
        recentWithPower.length;
      const diff =
        ((activity.averageWatts - recentAvgPower) / recentAvgPower) * 100;

      if (diff > 10) {
        insights.push({
          id: "power-above-avg",
          type: "positive",
          title: "Power above your recent average",
          body: voiced(personality, {
            chill: `${Math.round(diff)}% above your recent average — the legs were feeling it today! Could be fitness gains showing up, or just a great day.`,
            balanced: `${Math.round(diff)}% higher avg power than your recent rides. Strong performance — could indicate improving fitness or a particularly hard effort.`,
            tough_love: `${Math.round(diff)}% above recent average. That's not a fluke — something's working. Now prove it wasn't a one-off.`,
            drill_sergeant: `${Math.round(diff)}% above baseline. Outstanding. Power is trending up. Maintain this trajectory.`,
            science_nerd: `${Math.round(diff)}% above your 20-ride rolling average (${Math.round(activity.averageWatts)}w vs ${Math.round(recentAvgPower)}w). This positive deviation could reflect acute fitness gains (rising CTL) or indicate this was a harder effort relative to recent training distribution.`,
          }),
          metric: `+${Math.round(diff)}%`,
        });
      } else if (diff < -15) {
        insights.push({
          id: "power-below-avg",
          type: "neutral",
          title: "Lower power output",
          body: voiced(personality, {
            chill: `${Math.abs(Math.round(diff))}% below your usual — totally fine if this was intentional. Recovery rides and easy days are part of the process.`,
            balanced: `${Math.abs(Math.round(diff))}% below your recent average. This could be a recovery ride, endurance focus, or sign of accumulated fatigue.`,
            tough_love: `${Math.abs(Math.round(diff))}% below average. If that was by design, good. If not, check your recovery — sleep, nutrition, stress. Something might be off.`,
            drill_sergeant: `${Math.abs(Math.round(diff))}% below standard output. Assess: was this intentional recovery or are you carrying fatigue? Report honestly.`,
            science_nerd: `${Math.abs(Math.round(diff))}% below your rolling average. Possible explanations: intentional recovery/endurance focus (expected in polarized training), accumulated fatigue (check TSB), or environmental factors (heat, altitude, wind).`,
          }),
          metric: `${Math.round(diff)}%`,
        });
      }
    }
  }

  // ---- HR efficiency (power:HR ratio) ----
  if (
    activity.averageWatts &&
    activity.averageHeartrate &&
    activity.averageHeartrate > 0
  ) {
    const efficiency = activity.averageWatts / activity.averageHeartrate;
    const recentWithBoth = recentActivities
      .filter(
        (a) =>
          a.id !== activity.id &&
          a.averageWatts &&
          a.averageHeartrate &&
          a.averageHeartrate > 0,
      )
      .slice(0, 15);

    if (recentWithBoth.length >= 3) {
      const recentAvgEff =
        recentWithBoth.reduce(
          (s, a) => s + (a.averageWatts ?? 0) / (a.averageHeartrate ?? 1),
          0,
        ) / recentWithBoth.length;
      const effDiff = ((efficiency - recentAvgEff) / recentAvgEff) * 100;

      if (effDiff > 8) {
        insights.push({
          id: "efficiency-up",
          type: "positive",
          title: "Improved efficiency",
          body: voiced(personality, {
            chill: `Your power-to-HR ratio is ${Math.round(effDiff)}% better than recent rides. Getting more watts per heartbeat — that's your engine getting more efficient.`,
            balanced: `Your power-to-HR ratio is ${Math.round(effDiff)}% better than recent rides. Producing more watts per heartbeat is a key fitness marker.`,
            tough_love: `Power-to-HR ratio up ${Math.round(effDiff)}%. More watts, same heart rate — that's real fitness, not just showing up.`,
            drill_sergeant: `Efficiency up ${Math.round(effDiff)}%. Your cardiovascular system is adapting. More output per heartbeat. This is measurable progress.`,
            science_nerd: `Power:HR coupling improved ${Math.round(effDiff)}% (${efficiency.toFixed(2)} w/bpm vs ${recentAvgEff.toFixed(2)} avg). This metric reflects improved cardiac stroke volume and/or peripheral oxygen extraction — a reliable aerobic fitness indicator independent of power meter calibration.`,
          }),
          metric: `${efficiency.toFixed(2)} w/bpm`,
        });
      } else if (effDiff < -10) {
        insights.push({
          id: "efficiency-down",
          type: "improvement",
          title: "Reduced efficiency",
          body: voiced(personality, {
            chill: `Power-to-HR ratio is ${Math.abs(Math.round(effDiff))}% below your recent average. Could be fatigue, heat, or just an off day. Nothing to stress about.`,
            balanced: `Power-to-HR ratio is ${Math.abs(Math.round(effDiff))}% below recent average. Could indicate fatigue, heat, dehydration, or under-recovery.`,
            tough_love: `Efficiency down ${Math.abs(Math.round(effDiff))}%. Your heart's working harder for less power. Check your recovery — sleep, hydration, stress. Don't ignore this.`,
            drill_sergeant: `Efficiency deficit: ${Math.abs(Math.round(effDiff))}%. Heart rate elevated relative to output. Possible causes: fatigue, dehydration, thermal stress. Investigate and correct.`,
            science_nerd: `Power:HR decoupling of ${Math.abs(Math.round(effDiff))}% (${efficiency.toFixed(2)} vs ${recentAvgEff.toFixed(2)} avg). Cardiac drift beyond 5-8% typically indicates one of: accumulated fatigue (check TSB), thermal load, dehydration (>2% body mass), or insufficient recovery between sessions.`,
          }),
          metric: `${efficiency.toFixed(2)} w/bpm`,
        });
      }
    }
  }

  // ---- Endurance ride quality ----
  if (hours >= 2) {
    const elapsedHours = activity.elapsedTime / 3600;
    const moveRatio = activity.movingTime / activity.elapsedTime;

    insights.push({
      id: "endurance-ride",
      type: "positive",
      title: "Long endurance ride",
      body: voiced(personality, {
        chill: `${hours.toFixed(1)}h in the saddle — love to see it. These long rides are where the magic happens. Enjoy the recovery tonight.`,
        balanced: `${hours.toFixed(1)}h of riding builds aerobic capacity, fat metabolism, and mental resilience. These are the backbone of cycling fitness.`,
        tough_love: `${hours.toFixed(1)}h — that's a proper ride. Long efforts like this separate the committed from the casual. Well done.`,
        drill_sergeant: `${hours.toFixed(1)}h endurance mission complete. This is the work that builds the foundation. Short rides build short fitness. This builds the real thing.`,
        science_nerd: `${hours.toFixed(1)}h of sustained aerobic work — beyond the 2h mark, you significantly enhance mitochondrial density, capillarization, and lipid oxidation rate. These metabolic adaptations are duration-dependent and can't be replicated with shorter sessions.`,
      }),
      metric: `${hours.toFixed(1)}h`,
    });

    if (moveRatio < 0.8) {
      insights.push({
        id: "stop-time",
        type: "improvement",
        title: "Significant stop time",
        body: voiced(personality, {
          chill: `You were moving ${Math.round(moveRatio * 100)}% of the time. No big deal — stops happen. But fewer stops means more time in the zone if you're looking to optimize.`,
          balanced: `You were moving ${Math.round(moveRatio * 100)}% of the elapsed time. Reducing stops keeps your heart rate in the training zone longer for more effective adaptation.`,
          tough_love: `Only ${Math.round(moveRatio * 100)}% moving time. Every long stop lets your HR drop out of the training zone. Fewer stops, better adaptation.`,
          drill_sergeant: `${Math.round(moveRatio * 100)}% moving ratio is below standard. Excessive stops compromise training stimulus continuity. Plan your route to minimize interruptions.`,
          science_nerd: `Moving ratio of ${Math.round(moveRatio * 100)}% — below the 80% threshold. Extended stops allow HR to drop below Zone 2 floor, reducing the effective time-in-zone. For aerobic adaptation, sustained HR elevation (even at low power) is more effective than intermittent efforts with recovery gaps.`,
        }),
        metric: `${Math.round(moveRatio * 100)}% moving`,
      });
    }
  }

  // ---- Elevation achievement ----
  const elevFt = activity.totalElevationGain * 3.28084;
  if (elevFt > 3000) {
    insights.push({
      id: "big-climbing",
      type: "positive",
      title: "Serious climbing",
      body: voiced(personality, {
        chill: `${Math.round(elevFt).toLocaleString()} ft of climbing — that's a proper mountain day. Your legs earned every foot of that descent.`,
        balanced: `${Math.round(elevFt).toLocaleString()} ft of elevation gain builds leg strength, threshold power, and mental toughness that flat rides can't replicate.`,
        tough_love: `${Math.round(elevFt).toLocaleString()} ft climbed. Climbing is where you find out what you're made of. Flat-landers can't build what you just built.`,
        drill_sergeant: `${Math.round(elevFt).toLocaleString()} ft of vertical gained. Climbing builds power, grit, and race-winning fitness. Flat miles are filler. This is the real work.`,
        science_nerd: `${Math.round(elevFt).toLocaleString()} ft of elevation gain. Climbing increases force production per pedal stroke, recruiting more Type II muscle fibers and driving neuromuscular adaptations that improve threshold power. The eccentric loading on descents also stimulates muscle remodeling.`,
      }),
      metric: `${Math.round(elevFt).toLocaleString()} ft`,
    });
  }

  // ---- Cadence analysis ----
  if (activity.averageCadence) {
    if (activity.averageCadence < 70) {
      insights.push({
        id: "cadence-low",
        type: "improvement",
        title: "Low cadence",
        body: voiced(personality, {
          chill: `${Math.round(activity.averageCadence)} rpm avg — that's pretty grindy. Spinning a bit faster (85-95 rpm) is easier on the joints and more sustainable.`,
          balanced: `Avg cadence of ${Math.round(activity.averageCadence)} rpm — grinding a big gear increases muscle fatigue. Try targeting 85-95 rpm to shift load to your cardiovascular system.`,
          tough_love: `${Math.round(activity.averageCadence)} rpm — you're mashing. Drop a gear and spin. Your knees will thank you and you'll last longer on big rides.`,
          drill_sergeant: `${Math.round(activity.averageCadence)} rpm is below acceptable range. Target 85-95 rpm. Muscular fatigue from low cadence limits performance ceiling. Fix this.`,
          science_nerd: `Average cadence of ${Math.round(activity.averageCadence)} rpm falls below the optimal 85-95 rpm range (Lucia et al., 2004). Lower cadences increase per-pedal-stroke force, accelerating Type II fiber recruitment and glycogen depletion. Higher cadences shift metabolic cost toward the cardiovascular system, which has superior fatigue resistance.`,
        }),
        metric: `${Math.round(activity.averageCadence)} rpm`,
      });
    } else if (activity.averageCadence >= 85 && activity.averageCadence <= 95) {
      insights.push({
        id: "cadence-optimal",
        type: "positive",
        title: "Optimal cadence",
        body: voiced(personality, {
          chill: `${Math.round(activity.averageCadence)} rpm — smooth spinning. That's the sweet spot for sustainable riding.`,
          balanced: `${Math.round(activity.averageCadence)} rpm — right in the 85-95 sweet spot that reduces muscular fatigue and is metabolically efficient.`,
          tough_love: `${Math.round(activity.averageCadence)} rpm — textbook cadence. Efficient and sustainable. Keep it here.`,
          drill_sergeant: `${Math.round(activity.averageCadence)} rpm — optimal range achieved. Efficient power delivery with minimal muscular strain. Standard met.`,
          science_nerd: `${Math.round(activity.averageCadence)} rpm — within the 85-95 rpm optimal window. This cadence minimizes total metabolic cost (Foss & Hallén, 2005) by balancing muscular and cardiovascular demand, reducing peripheral fatigue during extended efforts.`,
        }),
        metric: `${Math.round(activity.averageCadence)} rpm`,
      });
    }
  }

  // ---- PRs ----
  if (activity.prCount > 0) {
    insights.push({
      id: "prs",
      type: "positive",
      title: `${activity.prCount} personal record${activity.prCount > 1 ? "s" : ""}`,
      body: voiced(personality, {
        chill: `${activity.prCount} PR${activity.prCount > 1 ? "s" : ""} — heck yeah! The training is clicking. Enjoy that one.`,
        balanced:
          "PRs are a direct indicator of fitness gains. Your training is producing measurable results on the road.",
        tough_love: `${activity.prCount} PR${activity.prCount > 1 ? "s" : ""}. Proof that the work is working. Don't get complacent — keep pushing.`,
        drill_sergeant: `${activity.prCount} personal record${activity.prCount > 1 ? "s" : ""} broken. This is what happens when you follow the program. Results. Keep executing.`,
        science_nerd: `${activity.prCount} segment PR${activity.prCount > 1 ? "s" : ""} — a concrete performance benchmark. PRs on repeated segments control for environmental variables, making them a reliable indicator of fitness improvement over time.`,
      }),
      metric: `${activity.prCount} PR${activity.prCount > 1 ? "s" : ""}`,
    });
  }

  // Sort: positive first, then neutral, then improvement
  const typeOrder: Record<string, number> = {
    positive: 0,
    neutral: 1,
    improvement: 2,
  };
  insights.sort((a, b) => typeOrder[a.type] - typeOrder[b.type]);

  return insights;
}

// ---- Rich Activity Analysis Types ----

export interface ActivityComparison {
  label: string;
  thisRide: number;
  yourAvg: number;
  unit: string;
  pctDiff: number;
  type: string;
}

export interface FitnessImpact {
  ctlBefore: number;
  ctlAfter: number;
  atlBefore: number;
  atlAfter: number;
  tsbBefore: number;
  tsbAfter: number;
}

export interface RideTag {
  label: string;
  color: string; // hex
  icon: string; // identifier
}

export interface ActivityAnalysis {
  rideType:
    | "recovery"
    | "endurance"
    | "tempo"
    | "threshold"
    | "race"
    | "unknown";
  rideLabel: string;
  rideDescription: string;
  tss: number | null;
  intensityFactor: number | null;
  normalizedPower: number | null;
  estimatedFtp: number | null;
  performanceScore: number;
  percentiles: {
    power: number | null;
    distance: number | null;
    speed: number | null;
    elevation: number | null;
    duration: number | null;
  };
  comparisons: ActivityComparison[];
  fitnessImpact: FitnessImpact | null;
  efficiency: {
    powerToHr: number | null;
    recentAvgPowerToHr: number | null;
    pctDiff: number | null;
  };
  movingRatio: number;
  tags: RideTag[];
  insights: ActivityInsight[];
  weekContext: {
    ridesThisWeek: number;
    tssThisWeek: number;
    hoursThisWeek: number;
  };
  recentTrend: {
    last5AvgPower: number | null;
    last5AvgDistance: number | null;
    last5AvgDuration: number | null;
  };
}

// ---- Percentile helper ----
function computePercentile(value: number, values: number[]): number {
  if (values.length === 0) return 50;
  const sorted = [...values].sort((a, b) => a - b);
  let count = 0;
  for (const v of sorted) {
    if (v < value) count++;
    else break;
  }
  return Math.round((count / sorted.length) * 100);
}

// ---- Ride classification ----
export function classifyRide(
  iif: number | null,
  hours: number,
  elevFt: number,
  prCount: number,
): { type: ActivityAnalysis["rideType"]; label: string; description: string } {
  if (prCount > 0 && iif && iif >= 0.9) {
    return {
      type: "race",
      label: "PR Day",
      description:
        "You set personal records — this is peak performance. Your training is translating to measurable gains on the road.",
    };
  }
  if (iif !== null) {
    if (iif >= 0.95)
      return {
        type: "race",
        label: "Race Effort",
        description:
          "All-out intensity. This kind of effort demands 48-72h recovery. The adaptations from this ride are significant.",
      };
    if (iif >= 0.85)
      return {
        type: "threshold",
        label: "Threshold Crusher",
        description:
          "You spent serious time near your limit. This is where FTP grows — the engine gets bigger from efforts like this.",
      };
    if (iif >= 0.75)
      return {
        type: "tempo",
        label: "Tempo Builder",
        description:
          "Sustained moderate-high effort. Builds muscular endurance and lactate clearance. The bridge between base and peak fitness.",
      };
    if (iif >= 0.55)
      return {
        type: "endurance",
        label: "Base Builder",
        description:
          "Aerobic zone riding. This is the foundation — fat oxidation, mitochondrial density, capillary growth. The work that makes everything else possible.",
      };
    if (iif < 0.55)
      return {
        type: "recovery",
        label: "Active Recovery",
        description:
          "Easy spinning promotes blood flow and adaptation without adding training stress. Smart riders recover deliberately.",
      };
  }
  if (elevFt > 3000)
    return {
      type: "tempo",
      label: "Mountain Day",
      description:
        "Serious climbing builds leg strength, threshold power, and the mental toughness that separates cyclists.",
    };
  if (hours >= 3)
    return {
      type: "endurance",
      label: "Long Ride",
      description:
        "Extended time in the saddle expands your aerobic ceiling, teaches your body to burn fat, and builds mental resilience.",
    };
  if (hours >= 1)
    return {
      type: "endurance",
      label: "Steady Ride",
      description:
        "Consistent training volume. Every ride counts toward the aerobic base that underpins all cycling performance.",
    };
  return {
    type: "unknown",
    label: "Quick Spin",
    description:
      "Short effort. Even brief rides maintain the habit and keep the legs turning over.",
  };
}

// ---- Performance score (0-100) ----
function computePerformanceScore(
  activity: ActivityWithContext,
  recentActivities: ActivityWithContext[],
  ftp: number | null,
): number {
  let score = 40; // base

  const hours = activity.movingTime / 3600;
  const miles = activity.distance / 1609.344;
  const elevFt = activity.totalElevationGain * 3.28084;
  const np = activity.weightedAverageWatts ?? activity.averageWatts ?? 0;
  const iif = ftp && ftp > 0 && np > 0 ? np / ftp : null;

  // Duration contribution (up to +15)
  score += Math.min(hours * 5, 15);

  // Distance contribution (up to +10)
  score += Math.min(miles * 0.3, 10);

  // Elevation (up to +10)
  score += Math.min(elevFt / 300, 10);

  // Intensity (up to +15)
  if (iif !== null) {
    if (iif >= 0.9) score += 15;
    else if (iif >= 0.8) score += 12;
    else if (iif >= 0.7) score += 8;
    else if (iif >= 0.55) score += 5;
  }

  // PRs (up to +10)
  score += Math.min(activity.prCount * 5, 10);

  // Power vs recent average bonus
  if (activity.averageWatts) {
    const recentPowers = recentActivities
      .filter((a) => a.id !== activity.id && a.averageWatts)
      .slice(0, 15)
      .map((a) => a.averageWatts!);
    if (recentPowers.length >= 3) {
      const avg = recentPowers.reduce((s, v) => s + v, 0) / recentPowers.length;
      const diff = ((activity.averageWatts - avg) / avg) * 100;
      if (diff > 15) score += 8;
      else if (diff > 5) score += 4;
    }
  }

  return Math.min(Math.round(score), 100);
}

// ---- Generate ride tags ----
function generateRideTags(
  activity: ActivityWithContext,
  iif: number | null,
  tss: number | null,
  movingRatio: number,
  percentiles: ActivityAnalysis["percentiles"],
): RideTag[] {
  const tags: RideTag[] = [];
  const hours = activity.movingTime / 3600;
  const elevFt = activity.totalElevationGain * 3.28084;
  const miles = activity.distance / 1609.344;

  if (activity.prCount > 0)
    tags.push({
      label: `${activity.prCount} PR${activity.prCount > 1 ? "s" : ""}`,
      color: "#6ee6ff",
      icon: "trophy",
    });
  if (iif !== null && iif >= 0.9)
    tags.push({ label: "High Intensity", color: "#ff6b6b", icon: "flame" });
  if (iif !== null && iif >= 0.75 && iif < 0.9)
    tags.push({ label: "Tempo Zone", color: "#f0a050", icon: "zap" });
  if (iif !== null && iif >= 0.55 && iif < 0.75)
    tags.push({ label: "Endurance Zone", color: "#4ade80", icon: "heart" });
  if (iif !== null && iif < 0.55)
    tags.push({ label: "Recovery", color: "#3a5a3a", icon: "moon" });
  if (tss !== null && tss >= 150)
    tags.push({ label: "Big TSS Day", color: "#c060ff", icon: "bolt" });
  if (hours >= 3)
    tags.push({ label: "Long Ride", color: "#6ee6ff", icon: "clock" });
  if (elevFt >= 3000)
    tags.push({ label: "Climbing Day", color: "#f0a050", icon: "mountain" });
  if (miles >= 50)
    tags.push({ label: "50+ Miles", color: "#6ee6ff", icon: "road" });
  if (miles >= 100)
    tags.push({ label: "Century", color: "#ffd700", icon: "medal" });
  if (movingRatio >= 0.95 && hours >= 0.5)
    tags.push({ label: "No Stops", color: "#4ade80", icon: "check" });
  if (
    activity.averageCadence &&
    activity.averageCadence >= 85 &&
    activity.averageCadence <= 95
  )
    tags.push({ label: "Optimal Cadence", color: "#a78bfa", icon: "spin" });
  if (percentiles.power !== null && percentiles.power >= 90)
    tags.push({ label: "Top 10% Power", color: "#ffd700", icon: "zap" });
  if (percentiles.distance !== null && percentiles.distance >= 90)
    tags.push({ label: "Top 10% Distance", color: "#ffd700", icon: "road" });
  if (activity.trainer)
    tags.push({ label: "Indoor", color: "#6e7a8b", icon: "home" });

  return tags.slice(0, 8);
}

// ---- Compute per-activity insights for a single activity by ID ----

export async function getActivityInsights(
  userId: string,
  activityId: string,
): Promise<{ analysis: ActivityAnalysis }> {
  // Fetch the target activity
  const activity = await prisma.stravaActivity.findFirst({
    where: { id: activityId, userId },
  });

  if (!activity) {
    return {
      analysis: {
        rideType: "unknown",
        rideLabel: "Unknown",
        rideDescription: "",
        tss: null,
        intensityFactor: null,
        normalizedPower: null,
        estimatedFtp: null,
        performanceScore: 0,
        percentiles: {
          power: null,
          distance: null,
          speed: null,
          elevation: null,
          duration: null,
        },
        comparisons: [],
        fitnessImpact: null,
        efficiency: {
          powerToHr: null,
          recentAvgPowerToHr: null,
          pctDiff: null,
        },
        movingRatio: 0,
        tags: [],
        insights: [],
        weekContext: { ridesThisWeek: 0, tssThisWeek: 0, hoursThisWeek: 0 },
        recentTrend: {
          last5AvgPower: null,
          last5AvgDistance: null,
          last5AvgDuration: null,
        },
      },
    };
  }

  // Fetch all activities for full context
  const allActivities = await prisma.stravaActivity.findMany({
    where: { userId },
    orderBy: { startDate: "desc" },
    take: 100,
  });

  const allForFtp = allActivities.map((a) => ({
    distance: a.distance,
    movingTime: a.movingTime,
    totalElevationGain: a.totalElevationGain,
    averageWatts: a.averageWatts,
    weightedAverageWatts: a.weightedAverageWatts,
    maxWatts: a.maxWatts,
    averageHeartrate: a.averageHeartrate,
    maxHeartrate: a.maxHeartrate,
    kilojoules: a.kilojoules,
    sufferScore: a.sufferScore,
    startDate: a.startDate,
    sportType: a.sportType,
    trainer: a.trainer,
  }));

  const ftp = estimateFtp(allForFtp);

  // Fetch user's coaching personality for voiced insights
  const coachProfile = await prisma.coachingProfile.findUnique({
    where: { userId },
    select: { personality: true },
  });
  const personality = coachProfile?.personality ?? "balanced";

  const toContext = (a: typeof activity): ActivityWithContext => ({
    id: a.id,
    distance: a.distance,
    movingTime: a.movingTime,
    elapsedTime: a.elapsedTime,
    totalElevationGain: a.totalElevationGain,
    averageWatts: a.averageWatts,
    weightedAverageWatts: a.weightedAverageWatts,
    maxWatts: a.maxWatts,
    averageHeartrate: a.averageHeartrate,
    maxHeartrate: a.maxHeartrate,
    averageCadence: a.averageCadence,
    averageSpeed: a.averageSpeed ?? 0,
    maxSpeed: a.maxSpeed ?? 0,
    kilojoules: a.kilojoules,
    sufferScore: a.sufferScore,
    startDate: a.startDate,
    sportType: a.sportType,
    trainer: a.trainer,
    prCount: a.prCount,
    achievementCount: a.achievementCount,
  });

  const actCtx = toContext(activity);
  const recentCtx = allActivities.map(toContext);
  const others = recentCtx.filter((a) => a.id !== actCtx.id);

  // Compute existing insights (personality-aware)
  const insights = computeActivityInsights(actCtx, recentCtx, ftp, personality);

  // ---- Derived metrics ----
  const np = activity.weightedAverageWatts ?? activity.averageWatts ?? 0;
  const iif = ftp && ftp > 0 && np > 0 ? np / ftp : null;
  const tss =
    ftp && ftp > 0 && np > 0 && iif
      ? Math.round(((activity.movingTime * np * iif) / (ftp * 3600)) * 100)
      : estimateTss(
          allForFtp.find(
            (a) => a.startDate.getTime() === activity.startDate.getTime(),
          ) ?? allForFtp[0],
          ftp,
        );

  const hours = activity.movingTime / 3600;
  const elevFt = activity.totalElevationGain * 3.28084;
  const movingRatio =
    activity.elapsedTime > 0 ? activity.movingTime / activity.elapsedTime : 1;

  // ---- Classification ----
  const classification = classifyRide(iif, hours, elevFt, activity.prCount);

  // ---- Performance score ----
  const performanceScore = computePerformanceScore(actCtx, recentCtx, ftp);

  // ---- Percentiles ----
  const percentiles: ActivityAnalysis["percentiles"] = {
    power: activity.averageWatts
      ? computePercentile(
          activity.averageWatts,
          others.filter((a) => a.averageWatts).map((a) => a.averageWatts!),
        )
      : null,
    distance: computePercentile(
      activity.distance,
      others.map((a) => a.distance),
    ),
    speed: activity.averageSpeed
      ? computePercentile(
          activity.averageSpeed,
          others.filter((a) => a.averageSpeed > 0).map((a) => a.averageSpeed),
        )
      : null,
    elevation:
      activity.totalElevationGain > 0
        ? computePercentile(
            activity.totalElevationGain,
            others.map((a) => a.totalElevationGain),
          )
        : null,
    duration: computePercentile(
      activity.movingTime,
      others.map((a) => a.movingTime),
    ),
  };

  // ---- Comparisons ----
  const comparisons: ActivityComparison[] = [];
  const avgDist =
    others.length > 0
      ? others.reduce((s, a) => s + a.distance, 0) / others.length
      : 0;
  if (avgDist > 0) {
    comparisons.push({
      label: "Distance",
      thisRide: Math.round((activity.distance / 1609.344) * 10) / 10,
      yourAvg: Math.round((avgDist / 1609.344) * 10) / 10,
      unit: "mi",
      pctDiff: Math.round(((activity.distance - avgDist) / avgDist) * 100),
      type: "distance",
    });
  }

  const avgDur =
    others.length > 0
      ? others.reduce((s, a) => s + a.movingTime, 0) / others.length
      : 0;
  if (avgDur > 0) {
    comparisons.push({
      label: "Duration",
      thisRide: Math.round(activity.movingTime / 60),
      yourAvg: Math.round(avgDur / 60),
      unit: "min",
      pctDiff: Math.round(((activity.movingTime - avgDur) / avgDur) * 100),
      type: "duration",
    });
  }

  const othersWithPower = others.filter((a) => a.averageWatts);
  if (activity.averageWatts && othersWithPower.length > 0) {
    const avgPow =
      othersWithPower.reduce((s, a) => s + (a.averageWatts ?? 0), 0) /
      othersWithPower.length;
    comparisons.push({
      label: "Avg Power",
      thisRide: Math.round(activity.averageWatts),
      yourAvg: Math.round(avgPow),
      unit: "w",
      pctDiff: Math.round(((activity.averageWatts - avgPow) / avgPow) * 100),
      type: "power",
    });
  }

  const avgElev =
    others.length > 0
      ? others.reduce((s, a) => s + a.totalElevationGain, 0) / others.length
      : 0;
  if (avgElev > 0) {
    comparisons.push({
      label: "Elevation",
      thisRide: Math.round(activity.totalElevationGain * 3.28084),
      yourAvg: Math.round(avgElev * 3.28084),
      unit: "ft",
      pctDiff: Math.round(
        ((activity.totalElevationGain - avgElev) / avgElev) * 100,
      ),
      type: "elevation",
    });
  }

  const othersWithSpeed = others.filter((a) => a.averageSpeed > 0);
  if (activity.averageSpeed && othersWithSpeed.length > 0) {
    const avgSpd =
      othersWithSpeed.reduce((s, a) => s + a.averageSpeed, 0) /
      othersWithSpeed.length;
    comparisons.push({
      label: "Avg Speed",
      thisRide: Math.round(activity.averageSpeed * 2.23694 * 10) / 10,
      yourAvg: Math.round(avgSpd * 2.23694 * 10) / 10,
      unit: "mph",
      pctDiff: Math.round(((activity.averageSpeed - avgSpd) / avgSpd) * 100),
      type: "speed",
    });
  }

  const othersWithHr = others.filter(
    (a) => a.averageHeartrate && a.averageHeartrate > 0,
  );
  if (activity.averageHeartrate && othersWithHr.length > 0) {
    const avgHr =
      othersWithHr.reduce((s, a) => s + (a.averageHeartrate ?? 0), 0) /
      othersWithHr.length;
    comparisons.push({
      label: "Avg HR",
      thisRide: Math.round(activity.averageHeartrate),
      yourAvg: Math.round(avgHr),
      unit: "bpm",
      pctDiff: Math.round(((activity.averageHeartrate - avgHr) / avgHr) * 100),
      type: "hr",
    });
  }

  // ---- Fitness Impact (PMC before and after this ride) ----
  let fitnessImpact: FitnessImpact | null = null;
  {
    const rideDate = startOfDay(activity.startDate);
    const activitiesBefore = allForFtp.filter(
      (a) => startOfDay(a.startDate) < rideDate,
    );
    const activitiesIncluding = allForFtp.filter(
      (a) => startOfDay(a.startDate) <= rideDate,
    );

    if (activitiesBefore.length > 0) {
      const curveBefore = computeLoadCurve(activitiesBefore, ftp, 90);
      const curveAfter = computeLoadCurve(activitiesIncluding, ftp, 90);

      const before =
        curveBefore.length > 0
          ? curveBefore[curveBefore.length - 1]
          : { ctl: 0, atl: 0, tsb: 0 };
      const after =
        curveAfter.length > 0
          ? curveAfter[curveAfter.length - 1]
          : { ctl: 0, atl: 0, tsb: 0 };

      fitnessImpact = {
        ctlBefore: Math.round(before.ctl * 10) / 10,
        ctlAfter: Math.round(after.ctl * 10) / 10,
        atlBefore: Math.round(before.atl * 10) / 10,
        atlAfter: Math.round(after.atl * 10) / 10,
        tsbBefore: Math.round(before.tsb * 10) / 10,
        tsbAfter: Math.round(after.tsb * 10) / 10,
      };
    }
  }

  // ---- Efficiency ----
  let efficiencyData: ActivityAnalysis["efficiency"] = {
    powerToHr: null,
    recentAvgPowerToHr: null,
    pctDiff: null,
  };
  if (
    activity.averageWatts &&
    activity.averageHeartrate &&
    activity.averageHeartrate > 0
  ) {
    const eff = activity.averageWatts / activity.averageHeartrate;
    const recentWithBoth = others
      .filter(
        (a) => a.averageWatts && a.averageHeartrate && a.averageHeartrate > 0,
      )
      .slice(0, 15);
    if (recentWithBoth.length >= 2) {
      const recentAvgEff =
        recentWithBoth.reduce(
          (s, a) => s + (a.averageWatts ?? 0) / (a.averageHeartrate ?? 1),
          0,
        ) / recentWithBoth.length;
      efficiencyData = {
        powerToHr: Math.round(eff * 100) / 100,
        recentAvgPowerToHr: Math.round(recentAvgEff * 100) / 100,
        pctDiff: Math.round(((eff - recentAvgEff) / recentAvgEff) * 100),
      };
    } else {
      efficiencyData.powerToHr = Math.round(eff * 100) / 100;
    }
  }

  // ---- Tags ----
  const tags = generateRideTags(actCtx, iif, tss, movingRatio, percentiles);

  // ---- Week context ----
  const rideDate = startOfDay(activity.startDate);
  const weekStart = new Date(rideDate);
  const dayOfWeek = weekStart.getDay();
  const mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  weekStart.setDate(weekStart.getDate() - mondayOffset);
  const weekEnd = addDays(weekStart, 7);

  const sameWeekActivities = allActivities.filter((a) => {
    const d = startOfDay(a.startDate);
    return d >= weekStart && d < weekEnd;
  });
  const weekTss = sameWeekActivities.reduce((s, a) => {
    return (
      s +
      estimateTss(
        {
          distance: a.distance,
          movingTime: a.movingTime,
          totalElevationGain: a.totalElevationGain,
          averageWatts: a.averageWatts,
          weightedAverageWatts: a.weightedAverageWatts,
          maxWatts: a.maxWatts,
          averageHeartrate: a.averageHeartrate,
          maxHeartrate: a.maxHeartrate,
          kilojoules: a.kilojoules,
          sufferScore: a.sufferScore,
          startDate: a.startDate,
          sportType: a.sportType,
          trainer: a.trainer,
        },
        ftp,
      )
    );
  }, 0);

  // ---- Recent trend (last 5 rides) ----
  const last5 = others.slice(0, 5);
  const last5Powers = last5
    .filter((a) => a.averageWatts)
    .map((a) => a.averageWatts!);

  const analysis: ActivityAnalysis = {
    rideType: classification.type,
    rideLabel: classification.label,
    rideDescription: classification.description,
    tss: tss !== null ? Math.round(tss) : null,
    intensityFactor: iif !== null ? Math.round(iif * 100) / 100 : null,
    normalizedPower: np > 0 ? Math.round(np) : null,
    estimatedFtp: ftp,
    performanceScore,
    percentiles,
    comparisons,
    fitnessImpact,
    efficiency: efficiencyData,
    movingRatio: Math.round(movingRatio * 100) / 100,
    tags,
    insights,
    weekContext: {
      ridesThisWeek: sameWeekActivities.length,
      tssThisWeek: Math.round(weekTss),
      hoursThisWeek:
        Math.round(
          sameWeekActivities.reduce((s, a) => s + a.movingTime, 0) / 360,
        ) / 10,
    },
    recentTrend: {
      last5AvgPower:
        last5Powers.length > 0
          ? Math.round(
              last5Powers.reduce((s, v) => s + v, 0) / last5Powers.length,
            )
          : null,
      last5AvgDistance:
        last5.length > 0
          ? Math.round(
              (last5.reduce((s, a) => s + a.distance, 0) /
                last5.length /
                1609.344) *
                10,
            ) / 10
          : null,
      last5AvgDuration:
        last5.length > 0
          ? Math.round(
              last5.reduce((s, a) => s + a.movingTime, 0) / last5.length / 60,
            )
          : null,
    },
  };

  return { analysis };
}

// ---- Compute brief (1-2 line) per-activity insight for feed cards ----

export function computeActivityBrief(
  activity: ActivityWithContext,
  recentActivities: ActivityWithContext[],
  ftp: number | null,
  personality: string = "balanced",
): { text: string; type: "positive" | "neutral" | "improvement" } | null {
  const np = activity.weightedAverageWatts ?? activity.averageWatts ?? 0;
  const hours = activity.movingTime / 3600;
  const miles = activity.distance / 1609.344;
  const elevFt = activity.totalElevationGain * 3.28084;
  const iif = ftp && ftp > 0 && np > 0 ? np / ftp : 0;
  const tss =
    ftp && ftp > 0 && np > 0
      ? Math.round(((activity.movingTime * np * iif) / (ftp * 3600)) * 100)
      : null;

  // PRs are always top priority
  if (activity.prCount > 0) {
    const extra = tss ? ` TSS ${tss}, IF ${iif.toFixed(2)}.` : "";
    return {
      text: voiced(personality, {
        chill: `${activity.prCount} PR${activity.prCount > 1 ? "s" : ""} — nice! The work is paying off.${extra}`,
        balanced: `${activity.prCount} personal record${activity.prCount > 1 ? "s" : ""} set — your training is paying off.${extra}`,
        tough_love: `${activity.prCount} PR${activity.prCount > 1 ? "s" : ""}. That's what happens when you put in the work.${extra}`,
        drill_sergeant: `${activity.prCount} PR${activity.prCount > 1 ? "s" : ""} broken. Results confirmed.${extra}`,
        science_nerd: `${activity.prCount} segment PR${activity.prCount > 1 ? "s" : ""} — a measurable fitness indicator.${extra}`,
      }),
      type: "positive",
    };
  }

  // Power vs recent average
  if (activity.averageWatts) {
    const recentWithPower = recentActivities
      .filter((a) => a.id !== activity.id && a.averageWatts)
      .slice(0, 15);

    if (recentWithPower.length >= 3) {
      const recentAvg =
        recentWithPower.reduce((s, a) => s + (a.averageWatts ?? 0), 0) /
        recentWithPower.length;
      const diff = ((activity.averageWatts - recentAvg) / recentAvg) * 100;

      if (diff > 10) {
        return {
          text: voiced(personality, {
            chill: `Power ${Math.round(diff)}% above your average — strong legs today!${tss ? ` TSS ${tss}.` : ""}`,
            balanced: `Power ${Math.round(diff)}% above your 15-ride average (${Math.round(activity.averageWatts)}w vs ${Math.round(recentAvg)}w).${tss ? ` TSS ${tss}.` : ""}`,
            tough_love: `${Math.round(diff)}% above your recent power average. Something's clicking.${tss ? ` TSS ${tss}.` : ""}`,
            drill_sergeant: `Power +${Math.round(diff)}% above baseline. Trending up.${tss ? ` TSS ${tss}.` : ""}`,
            science_nerd: `Avg power ${Math.round(diff)}% above 15-ride mean (${Math.round(activity.averageWatts)}w vs ${Math.round(recentAvg)}w).${tss ? ` TSS ${tss}.` : ""}`,
          }),
          type: "positive",
        };
      }
      if (diff < -15 && iif > 0) {
        return {
          text: voiced(personality, {
            chill: `Easy effort today — IF ${iif.toFixed(2)}. ${iif < 0.65 ? "Good recovery ride." : "Moderate pace."}`,
            balanced: `Lower power output than recent average. IF ${iif.toFixed(2)} — ${iif < 0.65 ? "recovery/endurance effort, good for base building" : "moderate effort"}.`,
            tough_love: `Power below your average. IF ${iif.toFixed(2)} — ${iif < 0.65 ? "recovery zone. Fine if intentional." : "check if fatigue is accumulating."}`,
            drill_sergeant: `Output below baseline. IF ${iif.toFixed(2)}. ${iif < 0.65 ? "Recovery classification — acceptable." : "Assess fatigue status."}`,
            science_nerd: `Power ${Math.abs(Math.round(diff))}% below rolling average. IF ${iif.toFixed(2)} — ${iif < 0.65 ? "Zone 1-2 recovery/endurance, supports aerobic adaptation." : "moderate zone, assess context."}`,
          }),
          type: "neutral",
        };
      }
    }
  }

  // Intensity classification with TSS
  if (ftp && ftp > 0 && np > 0 && tss) {
    if (iif >= 0.95) {
      return {
        text: voiced(personality, {
          chill: `Race-pace effort — IF ${iif.toFixed(2)}, TSS ${tss}. Take it easy for a couple days.`,
          balanced: `Race-pace effort — IF ${iif.toFixed(2)}, TSS ${tss}. Allow 48-72h recovery before next hard session.`,
          tough_love: `You went all-out — IF ${iif.toFixed(2)}, TSS ${tss}. Now recover properly or pay the price.`,
          drill_sergeant: `Maximum effort logged. IF ${iif.toFixed(2)}, TSS ${tss}. 48-72h recovery mandatory.`,
          science_nerd: `Supramaximal effort — IF ${iif.toFixed(2)}, TSS ${tss}. Requires 48-72h for neuromuscular recovery.`,
        }),
        type: "improvement",
      };
    }
    if (iif >= 0.85) {
      return {
        text: voiced(personality, {
          chill: `Solid threshold work — IF ${iif.toFixed(2)}, TSS ${tss}. That's the stuff that builds FTP.`,
          balanced: `Threshold work — IF ${iif.toFixed(2)}, TSS ${tss}. ${np}w avg for ${hours.toFixed(1)}h. Strong stimulus for FTP development.`,
          tough_love: `Threshold zone — IF ${iif.toFixed(2)}, TSS ${tss}. This is where you raise your ceiling. Good.`,
          drill_sergeant: `Threshold stimulus delivered. IF ${iif.toFixed(2)}, TSS ${tss}. ${np}w for ${hours.toFixed(1)}h. FTP development on track.`,
          science_nerd: `Threshold work — IF ${iif.toFixed(2)}, TSS ${tss}. ${np}w NP stimulates lactate turnpoint adaptation.`,
        }),
        type: "positive",
      };
    }
    if (iif >= 0.75) {
      return {
        text: voiced(personality, {
          chill: `Tempo effort — IF ${iif.toFixed(2)}, TSS ${tss}. Good push, don't overdo these.`,
          balanced: `Tempo effort — IF ${iif.toFixed(2)}, TSS ${tss}. Effective for building sustained power, but limit to 2-3x/week.`,
          tough_love: `Tempo zone — IF ${iif.toFixed(2)}, TSS ${tss}. Effective but draining. Keep these to 2-3x/week.`,
          drill_sergeant: `Tempo zone. IF ${iif.toFixed(2)}, TSS ${tss}. Limit to 2-3 sessions weekly. More is counterproductive.`,
          science_nerd: `Tempo effort — IF ${iif.toFixed(2)}, TSS ${tss}. Grey zone per Seiler's model; limit to 2-3×/week.`,
        }),
        type: "neutral",
      };
    }
    if (iif >= 0.55 && hours >= 1) {
      return {
        text: voiced(personality, {
          chill: `Zone 2 riding — IF ${iif.toFixed(2)}, TSS ${tss}. ${hours.toFixed(1)}h of pure base building. Love it.`,
          balanced: `Endurance zone — IF ${iif.toFixed(2)}, TSS ${tss}. ${hours.toFixed(1)}h of aerobic base building. This is where fitness is made.`,
          tough_love: `Zone 2 work — IF ${iif.toFixed(2)}, TSS ${tss}. ${hours.toFixed(1)}h building the engine. This is the real work.`,
          drill_sergeant: `Endurance zone logged. IF ${iif.toFixed(2)}, TSS ${tss}. ${hours.toFixed(1)}h of aerobic foundation work.`,
          science_nerd: `Zone 2 aerobic — IF ${iif.toFixed(2)}, TSS ${tss}. ${hours.toFixed(1)}h maximizing mitochondrial adaptation.`,
        }),
        type: "positive",
      };
    }
    if (iif < 0.55 && hours >= 0.3) {
      return {
        text: voiced(personality, {
          chill: `Easy spin — IF ${iif.toFixed(2)}, TSS ${tss}. Recovery rides are underrated.`,
          balanced: `Recovery spin — IF ${iif.toFixed(2)}, TSS ${tss}. Active recovery promotes blood flow and adaptation.`,
          tough_love: `Recovery ride — IF ${iif.toFixed(2)}, TSS ${tss}. Good discipline keeping it easy.`,
          drill_sergeant: `Recovery protocol. IF ${iif.toFixed(2)}, TSS ${tss}. Intensity kept appropriately low.`,
          science_nerd: `Zone 1 recovery — IF ${iif.toFixed(2)}, TSS ${tss}. Promotes parasympathetic tone and glycogen resynthesis.`,
        }),
        type: "neutral",
      };
    }
  }

  // Big climbing day
  if (elevFt > 3000) {
    return {
      text: voiced(personality, {
        chill: `${Math.round(elevFt).toLocaleString()} ft of climbing over ${miles.toFixed(1)} mi — proper mountain day.`,
        balanced: `${Math.round(elevFt).toLocaleString()} ft climbed over ${miles.toFixed(1)} mi. Building climbing strength and mental toughness.`,
        tough_love: `${Math.round(elevFt).toLocaleString()} ft gained. That's where you separate yourself from flat-landers.`,
        drill_sergeant: `${Math.round(elevFt).toLocaleString()} ft of vertical. ${miles.toFixed(1)} mi. Climbing builds what flat miles can't.`,
        science_nerd: `${Math.round(elevFt).toLocaleString()} ft elevation gain. High force-per-pedal-stroke climbing drives neuromuscular adaptation.`,
      }),
      type: "positive",
    };
  }

  // Long ride
  if (hours >= 2.5) {
    return {
      text: voiced(personality, {
        chill: `${hours.toFixed(1)}h long ride — ${miles.toFixed(1)} mi. That's a proper adventure.`,
        balanced: `${hours.toFixed(1)}h long ride — ${miles.toFixed(1)} mi. Extended endurance efforts expand aerobic capacity and fat oxidation.`,
        tough_love: `${hours.toFixed(1)}h, ${miles.toFixed(1)} mi. Long rides build what short rides can't. Well done.`,
        drill_sergeant: `${hours.toFixed(1)}h endurance mission. ${miles.toFixed(1)} mi. Duration-dependent adaptations achieved.`,
        science_nerd: `${hours.toFixed(1)}h ride — ${miles.toFixed(1)} mi. Beyond 2.5h, mitochondrial biogenesis and lipid oxidation are significantly enhanced.`,
      }),
      type: "positive",
    };
  }
  if (hours >= 1.5) {
    return {
      text: voiced(personality, {
        chill: `${hours.toFixed(1)}h ride, ${miles.toFixed(1)} mi${elevFt > 500 ? `, ${Math.round(elevFt).toLocaleString()} ft gained` : ""}. Solid day on the bike.`,
        balanced: `${hours.toFixed(1)}h ride, ${miles.toFixed(1)} mi${elevFt > 500 ? `, ${Math.round(elevFt).toLocaleString()} ft gained` : ""}. Solid training volume.`,
        tough_love: `${hours.toFixed(1)}h, ${miles.toFixed(1)} mi${elevFt > 500 ? `, ${Math.round(elevFt).toLocaleString()} ft` : ""}. Good volume. Keep stacking.`,
        drill_sergeant: `${hours.toFixed(1)}h logged. ${miles.toFixed(1)} mi${elevFt > 500 ? `, ${Math.round(elevFt).toLocaleString()} ft` : ""}. Volume targets met.`,
        science_nerd: `${hours.toFixed(1)}h, ${miles.toFixed(1)} mi${elevFt > 500 ? `, ${Math.round(elevFt).toLocaleString()} ft elevation` : ""}. Meaningful aerobic training stimulus.`,
      }),
      type: "positive",
    };
  }

  // Cadence feedback
  if (activity.averageCadence && activity.averageCadence < 70) {
    return {
      text: voiced(personality, {
        chill: `${Math.round(activity.averageCadence)} rpm is pretty grindy — try spinning a bit faster for easier joints.`,
        balanced: `Avg cadence ${Math.round(activity.averageCadence)} rpm is low — target 85-95 rpm to reduce joint stress and improve efficiency.`,
        tough_love: `${Math.round(activity.averageCadence)} rpm — you're mashing. Drop a gear and spin. Your knees will thank you.`,
        drill_sergeant: `Cadence ${Math.round(activity.averageCadence)} rpm — below standard. Target 85-95 rpm. Fix this.`,
        science_nerd: `Cadence ${Math.round(activity.averageCadence)} rpm — below the 85-95 rpm optimal range for metabolic efficiency.`,
      }),
      type: "improvement",
    };
  }

  // Short ride fallback
  if (hours >= 0.3) {
    return {
      text: voiced(personality, {
        chill: `${Math.round(hours * 60)} min, ${miles.toFixed(1)} mi${activity.averageWatts ? `, ${Math.round(activity.averageWatts)}w avg` : ""}. Every ride counts.`,
        balanced: `${Math.round(hours * 60)} min, ${miles.toFixed(1)} mi${activity.averageWatts ? `, ${Math.round(activity.averageWatts)}w avg` : ""}. Every ride counts toward consistency.`,
        tough_love: `${Math.round(hours * 60)} min${activity.averageWatts ? ` at ${Math.round(activity.averageWatts)}w` : ""}. Short, but you showed up. That matters.`,
        drill_sergeant: `${Math.round(hours * 60)} min logged. ${miles.toFixed(1)} mi. Consistency maintained.`,
        science_nerd: `${Math.round(hours * 60)} min, ${miles.toFixed(1)} mi${activity.averageWatts ? `, ${Math.round(activity.averageWatts)}w avg` : ""}. Contributes to weekly training frequency metrics.`,
      }),
      type: "neutral",
    };
  }

  return null;
}

// ---- Recommendations Engine ----

function generateRecommendations(
  activities: ActivityRecord[],
  ftp: number | null,
  loadCurve: TrainingLoad[],
  latestLoad: TrainingLoad | null,
  tsb: number,
  fitnessTrend: TrainingProfile["fitnessTrend"],
  recoveryStatus: TrainingProfile["recoveryStatus"],
  zoneDistribution: ZoneDistribution,
  consistencyScore: number,
  restDaysSinceLastRide: number,
  weeklyLoadRampPct: number | null,
  last7: ActivityRecord[],
  prev7: ActivityRecord[],
): Recommendation[] {
  const recs: Recommendation[] = [];
  const now = new Date();
  const today = startOfDay(now);

  // ---- 1. IMMEDIATE: What should your next ride be? ----
  if (recoveryStatus === "fatigued") {
    recs.push({
      id: "next-rest",
      type: "rest",
      title: "Take a full rest day",
      body: "Your body is carrying heavy fatigue. Riding now risks overtraining and injury. Take today completely off — no riding, focus on sleep and nutrition. Your fitness won't decline from one rest day, but your body will thank you.",
      priority: 1,
    });
  } else if (recoveryStatus === "tired") {
    recs.push({
      id: "next-easy",
      type: "ride",
      title: "Easy spin only — 30-45 min, Zone 1",
      body: `Your TSB is ${tsb.toFixed(0)} which means you're carrying fatigue. If you ride today, keep it genuinely easy: flat terrain, spinning at 90+ rpm, conversational pace. The goal is blood flow for recovery, not fitness building.`,
      priority: 1,
    });
  } else if (recoveryStatus === "fresh" || recoveryStatus === "recovered") {
    // Fresh — time for a hard effort
    const lastHardDaysAgo = findLastHardDay(activities, ftp, today);
    if (lastHardDaysAgo >= 2) {
      if (ftp && ftp > 0) {
        recs.push({
          id: "next-intervals",
          type: "ride",
          title: "You're fresh — time for intensity",
          body: `TSB is +${tsb.toFixed(0)} and you haven't gone hard in ${lastHardDaysAgo} days. Today is ideal for threshold intervals: warm up 15 min, then 3-4 × 8 min at ${Math.round(ftp * 0.95)}-${ftp}w with 4 min recovery between. Cool down 10 min. Target TSS: 70-90.`,
          priority: 1,
        });
      } else {
        recs.push({
          id: "next-hard",
          type: "ride",
          title: "You're fresh — push yourself today",
          body: `You're well-rested with ${lastHardDaysAgo} days since your last hard effort. Find some hills or do a tempo ride where you're breathing hard but sustainable. This is how you build the engine.`,
          priority: 1,
        });
      }
    } else {
      recs.push({
        id: "next-endurance",
        type: "ride",
        title: "Long endurance ride today",
        body: "You're recovered but went hard recently. Today is perfect for a longer Zone 2 endurance ride — 1.5 to 3 hours at a pace where you could hold a conversation. This builds the aerobic base that makes everything else faster.",
        priority: 1,
      });
    }
  } else {
    // Trained state — balanced
    recs.push({
      id: "next-balanced",
      type: "ride",
      title: "Moderate endurance ride — 60-90 min",
      body: "Your training load is balanced. A solid Zone 2 endurance ride today will build aerobic fitness without digging into recovery. Keep the intensity factor below 0.75 and focus on smooth pedaling.",
      priority: 1,
    });
  }

  // ---- 2. ZONE DISTRIBUTION COACHING ----
  if (zoneDistribution.totalClassified >= 5) {
    const easyPct = zoneDistribution.recovery + zoneDistribution.endurance;
    const hardPct = zoneDistribution.threshold + zoneDistribution.vo2max;

    if (easyPct < 60) {
      recs.push({
        id: "zone-more-easy",
        type: "focus",
        title: "You need more easy rides",
        body: `Only ${easyPct}% of your rides are in Zone 1-2 (recovery + endurance). Elite cyclists train 80% easy / 20% hard. Your hard sessions will actually produce BETTER results when surrounded by genuine easy days. Discipline yourself to ride easy on easy days.`,
        priority: 2,
      });
    }
    if (hardPct < 10 && zoneDistribution.totalClassified >= 8) {
      recs.push({
        id: "zone-add-intensity",
        type: "focus",
        title: "Add 1-2 hard sessions per week",
        body: "You're riding consistently but without enough intensity to drive adaptation. Add one interval session (threshold or VO2max efforts) and one tempo ride per week. The easy days build the base, but intensity is what makes you faster.",
        priority: 2,
      });
    }
    if (zoneDistribution.tempo > 40) {
      recs.push({
        id: "zone-tempo-trap",
        type: "warning",
        title: "You're stuck in the tempo trap",
        body: `${zoneDistribution.tempo}% of your rides are tempo — too hard to recover from, too easy to drive real adaptation. This is the most common training mistake. Polarize: ride EASY on easy days (Zone 1-2) and go HARD on hard days (threshold/VO2max). Eliminate the middle ground.`,
        priority: 2,
      });
    }
  }

  // ---- 3. CONSISTENCY COACHING ----
  if (consistencyScore < 50) {
    recs.push({
      id: "consistency-low",
      type: "focus",
      title: "Consistency is your biggest opportunity",
      body: "You've only trained in half the recent weeks. Fitness compounds over time — even 3 × 45-min rides per week will produce more gains than sporadic long rides. Set a minimum: ride at least 3 days every week, even if some rides are short and easy.",
      priority: 3,
    });
  } else if (consistencyScore >= 75) {
    // Already consistent — push volume or intensity
    const weeklyHrs = last7.reduce((s, a) => s + a.movingTime, 0) / 3600;
    if (weeklyHrs < 5 && fitnessTrend !== "building") {
      recs.push({
        id: "volume-bump",
        type: "focus",
        title: "Increase weekly volume by 1 hour",
        body: `You're riding ${weeklyHrs.toFixed(1)}h/week consistently — great. To keep improving, add one more hour per week. The easiest way: extend your longest ride by 30-45 min, or add one short recovery spin on a rest day.`,
        priority: 3,
      });
    }
  }

  // ---- 4. LOAD MANAGEMENT ----
  if (weeklyLoadRampPct !== null && weeklyLoadRampPct > 30) {
    recs.push({
      id: "ramp-warning",
      type: "warning",
      title: "Training load spiking too fast",
      body: `Your weekly TSS is up ${weeklyLoadRampPct}% from last week. The safe ramp rate is ~5-10% per week. Back off tomorrow with an easy day or rest to let your body absorb the training. Consistency beats heroics.`,
      priority: 2,
    });
  }

  if (restDaysSinceLastRide >= 5 && activities.length > 5) {
    recs.push({
      id: "return-easy",
      type: "ride",
      title: "Ease back in — don't go hero",
      body: `It's been ${restDaysSinceLastRide} days since your last ride. Your first ride back should be easy: 45-60 min, flat, low effort. Resist the urge to make up for lost time. Your body needs to readapt to the stress of cycling.`,
      priority: 1,
    });
  }

  // ---- 5. LONG-TERM DEVELOPMENT ----
  if (fitnessTrend === "declining" && activities.length > 10) {
    recs.push({
      id: "fitness-rebuild",
      type: "focus",
      title: "Your fitness is declining — rebuild with structure",
      body: "CTL has been dropping. To reverse this: commit to 4 rides per week minimum. Make 3 of them easy Zone 2 (building base) and 1 a hard interval session. Within 3-4 weeks you'll see the curve turn around.",
      priority: 2,
    });
  }

  if (fitnessTrend === "building") {
    recs.push({
      id: "fitness-building",
      type: "focus",
      title: "Your fitness is building — don't plateau",
      body: "CTL is trending up, which means your training is working. To keep progressing: increase your longest ride by 10% every 2 weeks, and make your hard sessions slightly harder or longer. Every 4th week, reduce volume by 30% to let your body super-compensate.",
      priority: 4,
    });
  }

  // ---- 6. FTP-SPECIFIC ----
  if (ftp && ftp > 0) {
    const ftpWkg = ftp / 75; // rough estimate, TODO: use actual weight
    if (ftpWkg < 2.5) {
      recs.push({
        id: "ftp-grow",
        type: "focus",
        title: "Build your threshold power",
        body: `Est. FTP is ${ftp}w. Sweet spot training (88-94% FTP = ${Math.round(ftp * 0.88)}-${Math.round(ftp * 0.94)}w) for 2 × 20 min is the most time-efficient way to raise your threshold. Do this 2× per week with easy days between.`,
        priority: 3,
      });
    }
  }

  // Sort by priority
  recs.sort((a, b) => a.priority - b.priority);

  return recs;
}

// Helper: find how many days ago the last hard effort was
function findLastHardDay(
  activities: ActivityRecord[],
  ftp: number | null,
  today: Date,
): number {
  if (!ftp || ftp <= 0) return 3; // default
  const sorted = [...activities].sort(
    (a, b) => b.startDate.getTime() - a.startDate.getTime(),
  );
  for (const a of sorted) {
    const np = a.weightedAverageWatts ?? a.averageWatts ?? 0;
    if (np / ftp > 0.8) {
      return daysBetween(today, startOfDay(a.startDate));
    }
  }
  return 7;
}

export async function computeTrainingProfile(
  userId: string,
): Promise<TrainingProfile> {
  // Fetch all activities (provider-agnostic — currently strava only)
  const activities = await prisma.stravaActivity.findMany({
    where: { userId },
    select: {
      distance: true,
      movingTime: true,
      totalElevationGain: true,
      averageWatts: true,
      weightedAverageWatts: true,
      maxWatts: true,
      averageHeartrate: true,
      maxHeartrate: true,
      kilojoules: true,
      sufferScore: true,
      startDate: true,
      sportType: true,
      trainer: true,
    },
    orderBy: { startDate: "asc" },
  });

  const now = new Date();
  const today = startOfDay(now);

  // Estimate FTP
  const ftp = estimateFtp(activities);

  // Compute load curve (last 90 days)
  const loadCurve = computeLoadCurve(activities, ftp, 90);

  // Current CTL/ATL/TSB
  const latestLoad =
    loadCurve.length > 0 ? loadCurve[loadCurve.length - 1] : null;

  // This week stats
  const last7 = activities.filter(
    (a) => daysBetween(today, startOfDay(a.startDate)) < 7,
  );
  const weeklyHours = last7.reduce((s, a) => s + a.movingTime, 0) / 3600;
  const weeklyDistance = last7.reduce((s, a) => s + a.distance, 0);
  const weeklyElevation = last7.reduce((s, a) => s + a.totalElevationGain, 0);

  // Consistency score (0-100)
  // Based on ride frequency over last 8 weeks
  const last56 = activities.filter(
    (a) => daysBetween(today, startOfDay(a.startDate)) < 56,
  );
  const rideDatesSet = new Set(last56.map((a) => dateKey(a.startDate)));
  const weeksWithActivity = [0, 1, 2, 3, 4, 5, 6, 7].filter((w) =>
    [...rideDatesSet].some((d) => {
      const dd = daysBetween(today, new Date(d));
      return dd >= w * 7 && dd < (w + 1) * 7;
    }),
  ).length;
  const consistencyScore = Math.round((weeksWithActivity / 8) * 100);

  // Rest days since last ride
  const sorted = [...activities].sort(
    (a, b) => b.startDate.getTime() - a.startDate.getTime(),
  );
  const lastRide = sorted[0];
  const restDaysSinceLastRide = lastRide
    ? daysBetween(today, startOfDay(lastRide.startDate))
    : 999;

  // Consecutive ride days
  let consecutiveRideDays = 0;
  for (let d = addDays(today, 0); ; d = addDays(d, -1)) {
    if (rideDatesSet.has(dateKey(d))) consecutiveRideDays++;
    else break;
  }

  // Generate insights
  const insights = generateInsights(activities, ftp, loadCurve);

  // ---- Enhanced: Zone Distribution ----
  const zoneDistribution: ZoneDistribution = {
    recovery: 0,
    endurance: 0,
    tempo: 0,
    threshold: 0,
    vo2max: 0,
    totalClassified: 0,
  };
  if (ftp && ftp > 0) {
    const last90 = activities.filter(
      (a) => daysBetween(today, startOfDay(a.startDate)) < 90,
    );
    const withPower = last90.filter(
      (a) => a.weightedAverageWatts || a.averageWatts,
    );
    // Weight by duration — a 3hr endurance ride counts more than a 30min interval session.
    // Use lowered IF thresholds for ride-level averages: warm-up, cool-down, coasting,
    // and recovery between efforts compress whole-ride IF well below effort-level IF.
    let totalTime = 0;
    for (const a of withPower) {
      const np = a.weightedAverageWatts ?? a.averageWatts ?? 0;
      const iif = np / ftp;
      const dur = a.movingTime;
      totalTime += dur;
      if (iif < 0.5) zoneDistribution.recovery += dur;
      else if (iif < 0.65) zoneDistribution.endurance += dur;
      else if (iif < 0.8) zoneDistribution.tempo += dur;
      else if (iif < 0.93) zoneDistribution.threshold += dur;
      else zoneDistribution.vo2max += dur;
    }
    zoneDistribution.totalClassified = withPower.length;
    if (totalTime > 0) {
      zoneDistribution.recovery = Math.round(
        (zoneDistribution.recovery / totalTime) * 100,
      );
      zoneDistribution.endurance = Math.round(
        (zoneDistribution.endurance / totalTime) * 100,
      );
      zoneDistribution.tempo = Math.round(
        (zoneDistribution.tempo / totalTime) * 100,
      );
      zoneDistribution.threshold = Math.round(
        (zoneDistribution.threshold / totalTime) * 100,
      );
      zoneDistribution.vo2max = Math.round(
        (zoneDistribution.vo2max / totalTime) * 100,
      );
    }
  }

  // ---- Enhanced: Fitness Trend ----
  let fitnessTrend: TrainingProfile["fitnessTrend"] = "unknown";
  if (loadCurve.length >= 14) {
    const twoWeeksAgo = loadCurve[loadCurve.length - 14];
    const ctlChange = (latestLoad?.ctl ?? 0) - twoWeeksAgo.ctl;
    if (ctlChange > 3) fitnessTrend = "building";
    else if (ctlChange < -3) fitnessTrend = "declining";
    else fitnessTrend = "maintaining";
  }

  // ---- Enhanced: Recovery Status ----
  let recoveryStatus: TrainingProfile["recoveryStatus"] = "trained";
  const tsb = latestLoad?.tsb ?? 0;
  if (tsb > 20) recoveryStatus = "fresh";
  else if (tsb > 5) recoveryStatus = "recovered";
  else if (tsb >= -10) recoveryStatus = "trained";
  else if (tsb >= -25) recoveryStatus = "tired";
  else recoveryStatus = "fatigued";

  // ---- Enhanced: Weekly Progression (last 8 weeks) ----
  const weeklyProgression: WeekSummary[] = [];
  for (let w = 7; w >= 0; w--) {
    const weekStart = addDays(today, -w * 7 - today.getDay());
    const weekEnd = addDays(weekStart, 7);
    const weekActivities = activities.filter((a) => {
      const d = startOfDay(a.startDate);
      return d >= weekStart && d < weekEnd;
    });
    const powers = weekActivities
      .filter((a) => a.averageWatts)
      .map((a) => a.averageWatts!);
    weeklyProgression.push({
      weekStart: dateKey(weekStart),
      rides: weekActivities.length,
      hours:
        Math.round(weekActivities.reduce((s, a) => s + a.movingTime, 0) / 360) /
        10,
      distanceMiles:
        Math.round(
          (weekActivities.reduce((s, a) => s + a.distance, 0) / 1609.344) * 10,
        ) / 10,
      elevationFt: Math.round(
        weekActivities.reduce((s, a) => s + a.totalElevationGain, 0) * 3.28084,
      ),
      tss: weekActivities.reduce((s, a) => s + estimateTss(a, ftp), 0),
      avgPower:
        powers.length > 0
          ? Math.round(powers.reduce((s, v) => s + v, 0) / powers.length)
          : null,
    });
  }

  // ---- Enhanced: Totals ----
  const totalDistMeters = activities.reduce((s, a) => s + a.distance, 0);
  const totalElevMeters = activities.reduce(
    (s, a) => s + a.totalElevationGain,
    0,
  );
  const totalSeconds = activities.reduce((s, a) => s + a.movingTime, 0);
  const avgDurationSec =
    activities.length > 0 ? totalSeconds / activities.length : 0;
  const trainingAgeDays =
    activities.length > 0
      ? daysBetween(today, startOfDay(sorted[sorted.length - 1].startDate))
      : 0;

  // Best recent power & longest recent ride (last 28 days)
  const last28 = activities.filter(
    (a) => daysBetween(today, startOfDay(a.startDate)) < 28,
  );
  const longestRecent = last28.reduce(
    (best, a) => (a.distance > best ? a.distance : best),
    0,
  );
  const bestPower28 = last28
    .filter((a) => a.weightedAverageWatts || a.averageWatts)
    .reduce((best, a) => {
      const np = a.weightedAverageWatts ?? a.averageWatts ?? 0;
      return np > best ? np : best;
    }, 0);

  // ---- Enhanced: Weekly Load Ramp ----
  const prev7 = activities.filter((a) => {
    const d = daysBetween(today, startOfDay(a.startDate));
    return d >= 7 && d < 14;
  });
  const thisWeekTss = last7.reduce((s, a) => s + estimateTss(a, ftp), 0);
  const lastWeekTss = prev7.reduce((s, a) => s + estimateTss(a, ftp), 0);
  const weeklyLoadRampPct =
    lastWeekTss > 0
      ? Math.round(((thisWeekTss - lastWeekTss) / lastWeekTss) * 100)
      : null;

  // ---- Enhanced: HR Efficiency ----
  const recentWithBoth = last28.filter(
    (a) =>
      a.averageWatts &&
      a.averageHeartrate &&
      (a.averageHeartrate as number) > 0,
  );
  let avgHrEfficiency: number | null = null;
  let peakHrEfficiency: number | null = null;
  if (recentWithBoth.length >= 2) {
    const effs = recentWithBoth.map(
      (a) => (a.averageWatts ?? 0) / (a.averageHeartrate ?? 1),
    );
    avgHrEfficiency =
      Math.round((effs.reduce((s, v) => s + v, 0) / effs.length) * 100) / 100;
    peakHrEfficiency = Math.round(Math.max(...effs) * 100) / 100;
  }

  // ---- Enhanced: Recommendations Engine ----
  const recommendations = generateRecommendations(
    activities,
    ftp,
    loadCurve,
    latestLoad,
    tsb,
    fitnessTrend,
    recoveryStatus,
    zoneDistribution,
    consistencyScore,
    restDaysSinceLastRide,
    weeklyLoadRampPct,
    last7,
    prev7,
  );

  return {
    estimatedFtp: ftp,
    fitnessScore: latestLoad?.ctl ?? 0,
    fatigueScore: latestLoad?.atl ?? 0,
    formScore: latestLoad?.tsb ?? 0,
    weeklyHours: Math.round(weeklyHours * 10) / 10,
    weeklyDistance,
    weeklyElevation,
    consistencyScore,
    restDaysSinceLastRide,
    consecutiveRideDays,
    totalRides: activities.length,
    loadTrend: loadCurve,
    insights,
    fitnessTrend,
    recoveryStatus,
    zoneDistribution,
    recommendations,
    weeklyProgression,
    trainingAgeDays,
    totalDistanceMiles: Math.round(totalDistMeters / 1609.344),
    totalElevationFt: Math.round(totalElevMeters * 3.28084),
    totalHours: Math.round(totalSeconds / 360) / 10,
    avgRideDurationMin: Math.round(avgDurationSec / 60),
    longestRecentRideMiles: Math.round((longestRecent / 1609.344) * 10) / 10,
    bestRecentPower: bestPower28 > 0 ? Math.round(bestPower28) : null,
    weeklyLoadRampPct,
    avgHrEfficiency,
    peakHrEfficiency,
  };
}
