import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useState } from "react";
import {
  Pressable,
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
import { ScoreRing } from "../../src/components/ui/ScoreRing";
import { SectionHeader } from "../../src/components/ui/SectionHeader";
import { ShimmerList } from "../../src/components/ui/Shimmer";
import { WorkoutIcon } from "../../src/components/ui/WorkoutIcon";
import { apiFetch, apiPost } from "../../src/lib/api";
import { fmtDate } from "../../src/lib/format";
import { colors, fonts, radius, spacing } from "../../src/lib/theme";

// ── Full API types ──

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

interface RideAdvice {
  date: string;
  dayLabel: string;
  score: number;
  verdict: string;
  message: string;
}

interface DayWeather {
  date: string;
  tempHigh: number;
  tempLow: number;
  condition: string;
  precipProb: number;
  windSpeedMax: number;
  humidity: number;
  uvIndexMax: number;
}

interface ForecastReport {
  days: DayWeather[];
  rideAdvice: RideAdvice[];
}

interface StreakView {
  current: number;
  longest: number;
  lastRideDate: string | null;
}

interface CoachingData {
  hasPlan: boolean;
  hasProfile: boolean;
  coachingProfile: {
    personality: string;
    primaryGoal: string;
    coachName: string;
    weeklyHoursAvailable: number;
    experienceLevel: string;
    currentStreak: number;
    longestStreak: number;
  };
  plan: {
    name: string;
    phase: string;
    weekCurrent: number;
    weekCount: number;
    summary: string;
    methodology: string;
    weeklyHoursTarget: number;
    weeklyTssTarget: number;
    ftpTarget: number | null;
    startDate: string;
    endDate: string;
  } | null;
  todayWorkout: WorkoutView | null;
  upcomingWorkouts: WorkoutView[];
  recentMessages: {
    id: string;
    title: string;
    body: string;
    type: string;
    mood: string;
    read: boolean;
    createdAt: string;
    technique: string | null;
  }[];
  goals: GoalView[];
  weekProgress: WeekProgress;
  coachStatus: CoachStatus;
  streak: StreakView;
}

const PERSONALITY_EMOJI: Record<string, string> = {
  chill: "😎",
  balanced: "🎯",
  tough_love: "💪",
  drill_sergeant: "�",
  science_nerd: "🧬",
};

const GOAL_LABELS: Record<string, string> = {
  general_fitness: "General Fitness",
  endurance: "Build Endurance",
  ftp_building: "Build FTP",
  speed: "Speed & Power",
  climbing: "Climbing",
  racing: "Race Prep",
  weight_loss: "Weight Management",
  gran_fondo: "Gran Fondo / Event",
  just_ride: "Just Ride",
  fun: "Fun & Adventure",
};

const MOOD_COLORS: Record<string, string> = {
  fired_up: colors.ember,
  proud: colors.positive,
  tough_love: colors.metricHr,
  chill: colors.cyan,
  serious: colors.warning,
  celebratory: "#c060ff",
};

const MSG_TYPE_ACCENT: Record<string, string> = {
  daily_briefing: colors.cyan,
  post_ride: colors.ember,
  motivation: colors.metricEnergy,
  weekly_summary: colors.metricSpeed,
  streak_milestone: colors.warning,
  phase_transition: colors.positive,
  re_engagement: colors.metricHr,
};

const TECHNIQUE_LABELS: Record<string, { label: string; color: string }> = {
  "4C": { label: "4C Framework", color: colors.cyan },
  "4S": { label: "4S Method", color: colors.positive },
  MI: { label: "Motivational Interviewing", color: "#c060ff" },
  feed_forward: { label: "Feed Forward", color: colors.warning },
  GROW: { label: "GROW Model", color: colors.cyan },
  SFBC: { label: "Solution-Focused", color: colors.positive },
  AI_4D: { label: "Appreciative Inquiry", color: colors.ember },
  SDT: { label: "Self-Determination", color: "#c060ff" },
  nudge: { label: "Nudge", color: colors.warning },
  CBT: { label: "Cognitive Reframe", color: colors.metricHr },
  PERMA: { label: "Positive Psych", color: colors.positive },
};

const WORKOUT_TYPE_COLORS: Record<string, string> = {
  recovery: colors.positive,
  endurance: colors.cyan,
  sweetspot: colors.warning,
  tempo: colors.warning,
  threshold: colors.metricHr,
  vo2max: "#c060ff",
  rest: colors.steelDark,
};

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const VERDICT_CONFIG: Record<string, { color: string; label: string }> = {
  send_it: { color: colors.positive, label: "SEND IT" },
  decent: { color: colors.cyan, label: "DECENT" },
  iffy: { color: colors.warning, label: "IFFY" },
  nope: { color: colors.metricHr, label: "NOPE" },
};

const WEATHER_EMOJI: Record<string, string> = {
  clear: "☀️",
  partly_cloudy: "⛅",
  overcast: "☁️",
  fog: "🌫️",
  drizzle: "🌦️",
  rain: "🌧️",
  heavy_rain: "🌧️",
  snow: "❄️",
  freezing: "🥶",
  thunderstorm: "⛈️",
};

// ── Animated progress bar ──
function ProgressBar({ pct, color }: { pct: number; color: string }) {
  const width = useSharedValue(0);
  useEffect(() => {
    width.value = withDelay(
      200,
      withTiming(pct, { duration: 800, easing: Easing.out(Easing.cubic) }),
    );
  }, [pct]);
  const animStyle = useAnimatedStyle(() => ({
    width: `${Math.min(width.value, 100)}%` as any,
  }));
  return (
    <View
      style={{
        height: 3,
        backgroundColor: colors.line,
        borderRadius: 2,
        overflow: "hidden",
      }}
    >
      <Animated.View
        style={[
          { height: 3, borderRadius: 2, backgroundColor: color },
          animStyle,
        ]}
      />
    </View>
  );
}

export default function CoachingScreen() {
  const [data, setData] = useState<CoachingData | null>(null);
  const [forecast, setForecast] = useState<ForecastReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [motivating, setMotivating] = useState(false);
  const [cooldownMsg, setCooldownMsg] = useState<string | null>(null);
  const [showAllMsgs, setShowAllMsgs] = useState(false);
  const [expandedWorkout, setExpandedWorkout] = useState<string | null>(null);
  const [expandedMsg, setExpandedMsg] = useState<string | null>(null);
  const [skipping, setSkipping] = useState(false);
  const [creatingPlan, setCreatingPlan] = useState(false);
  const [nutritionSnap, setNutritionSnap] = useState<{
    goal: { dailyCalorieTarget: number; goalType: string };
    today: {
      calories: number;
      caloriesBurned: number;
      protein: number;
      mealsLogged: number;
    };
    week: {
      avgCalories: number;
      daysLogged: number;
      compliancePct: number;
      goalAdherence: number | null;
    };
  } | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const d = await apiFetch<CoachingData>("/api/coaching");
      setData(d);
    } catch (err) {
      console.error("Failed to fetch coaching:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    apiFetch<{ forecast: ForecastReport | null }>("/api/weather/forecast")
      .then((r) => {
        if (r?.forecast) setForecast(r.forecast);
      })
      .catch(() => {});
    apiFetch<any>("/api/nutrition")
      .then((r) => {
        if (r?.goal) {
          setNutritionSnap({
            goal: {
              dailyCalorieTarget: r.goal.dailyCalorieTarget,
              goalType: r.goal.goal,
            },
            today: {
              calories: r.today?.totals?.calories ?? 0,
              caloriesBurned: r.today?.caloriesBurned ?? 0,
              protein: r.today?.totals?.protein ?? 0,
              mealsLogged: r.today?.meals?.length ?? 0,
            },
            week: {
              avgCalories: r.week?.avgCalories ?? 0,
              daysLogged: r.week?.daysLogged ?? 0,
              compliancePct: r.week?.compliancePct ?? 0,
              goalAdherence: r.week?.goalAdherence ?? null,
            },
          });
        }
      })
      .catch(() => {});
  }, [fetchData]);

  async function handleMotivate() {
    if (motivating) return;
    setMotivating(true);
    setCooldownMsg(null);
    try {
      const res = await apiPost<any>("/api/coaching/motivation");
      if (res.cooldown) {
        setCooldownMsg(`Chill for ${res.minutesLeft}m before asking again`);
      } else {
        fetchData();
      }
    } catch {
      setCooldownMsg("Couldn't reach your coach right now");
    } finally {
      setMotivating(false);
    }
  }

  async function handleSkipWorkout(workoutId: string) {
    if (skipping) return;
    setSkipping(true);
    try {
      await apiPost(`/api/coaching/workouts/${workoutId}/skip`);
      fetchData();
    } catch (err) {
      console.error("Failed to skip workout:", err);
    } finally {
      setSkipping(false);
    }
  }

  async function handleMarkRead(messageId: string) {
    try {
      await apiPost(`/api/coaching/messages/${messageId}/read`);
      if (data) {
        setData({
          ...data,
          recentMessages: data.recentMessages.map((m) =>
            m.id === messageId ? { ...m, read: true } : m,
          ),
        });
      }
    } catch (err) {
      console.error("Failed to mark message read:", err);
    }
  }

  async function handleCreatePlan() {
    if (creatingPlan) return;
    setCreatingPlan(true);
    try {
      await apiPost("/api/coaching/plan");
      fetchData();
    } catch (err) {
      console.error("Failed to create plan:", err);
    } finally {
      setCreatingPlan(false);
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.content}>
          <Text style={styles.pageTitle}>Coach</Text>
          <ShimmerList count={4} />
        </View>
      </SafeAreaView>
    );
  }

  if (!data?.hasProfile) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.content}>
          <Text style={styles.pageTitle}>Coach</Text>
          <FadeIn delay={100}>
            <View style={styles.emptyCard}>
              <Ionicons name="flash-outline" size={36} color={colors.ember} />
              <Text style={styles.emptyTitle}>Set Up Your Coach</Text>
              <Text style={styles.emptyBody}>
                Configure your coaching profile on the web to unlock
                personalized training plans, daily briefings, and post-ride
                feedback.
              </Text>
              <View style={styles.emptyBadge}>
                <Text style={styles.emptyBadgeText}>cadiv.cc/app/coaching</Text>
              </View>
            </View>
          </FadeIn>
        </View>
      </SafeAreaView>
    );
  }

  const profile = data.coachingProfile;
  const plan = data.plan;
  const workout = data.todayWorkout;
  const upcoming = data.upcomingWorkouts ?? [];
  const goals = data.goals ?? [];
  const wp = data.weekProgress;
  const cs = data.coachStatus;
  const allMessages = data.recentMessages ?? [];
  const messages = showAllMsgs ? allMessages : allMessages.slice(0, 3);
  const progressPct = plan
    ? Math.round((plan.weekCurrent / plan.weekCount) * 100)
    : 0;
  const moodColor = MOOD_COLORS[cs?.mood] || colors.warning;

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
              fetchData();
            }}
            tintColor={colors.ember}
          />
        }
      >
        <Text style={styles.pageTitle}>Coach</Text>

        {/* ── Coach Status Hero ── */}
        {cs && (
          <FadeIn delay={0}>
            <View
              style={[styles.statusHero, { borderColor: moodColor + "30" }]}
            >
              <View style={styles.statusHeroRow}>
                <View
                  style={[
                    styles.moodCircle,
                    {
                      backgroundColor: moodColor + "18",
                      borderColor: moodColor + "33",
                    },
                  ]}
                >
                  <Text style={{ fontSize: 22 }}>
                    {PERSONALITY_EMOJI[profile?.personality] || "⚡"}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.statusHeadline}>{cs.headline}</Text>
                  <Text style={[styles.statusSubtext, { color: moodColor }]}>
                    {cs.subtext}
                  </Text>
                  {plan && (
                    <View style={styles.statusMeta}>
                      <Text style={styles.statusMetaText}>{plan.name}</Text>
                      <Text style={styles.statusDot}>·</Text>
                      <Text style={styles.statusMetaText}>
                        Wk {plan.weekCurrent}/{plan.weekCount}
                      </Text>
                      <Text style={styles.statusDot}>·</Text>
                      <Text
                        style={[styles.statusMetaPhase, { color: moodColor }]}
                      >
                        {plan.phase}
                      </Text>
                    </View>
                  )}
                </View>
                <Pressable
                  style={({ pressed }) => [
                    styles.motivateBtn,
                    pressed && { opacity: 0.7 },
                  ]}
                  onPress={handleMotivate}
                  disabled={motivating}
                >
                  <Ionicons
                    name={motivating ? "hourglass-outline" : "flash"}
                    size={13}
                    color={colors.ember}
                  />
                  <Text style={styles.motivateBtnText}>
                    {motivating ? "..." : "Motivate"}
                  </Text>
                </Pressable>
              </View>
              {cooldownMsg && (
                <Text style={styles.cooldownText}>{cooldownMsg}</Text>
              )}
            </View>
          </FadeIn>
        )}

        {/* ── Today's Workout (full detail) ── */}
        <FadeIn delay={80}>
          <SectionHeader accentColor={colors.ember}>
            {workout ? "Today's Workout" : "Today — Rest Day"}
          </SectionHeader>
          {workout ? (
            <View style={styles.workoutCard}>
              <View style={styles.workoutTop}>
                <View
                  style={[
                    styles.workoutIconWrap,
                    {
                      backgroundColor:
                        (WORKOUT_TYPE_COLORS[workout.type] || colors.ember) +
                        "12",
                      borderColor:
                        (WORKOUT_TYPE_COLORS[workout.type] || colors.ember) +
                        "25",
                    },
                  ]}
                >
                  <WorkoutIcon type={workout.type || "ride"} size={28} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.workoutTopRow}>
                    <View
                      style={[
                        styles.workoutTypeBadge,
                        {
                          backgroundColor:
                            (WORKOUT_TYPE_COLORS[workout.type] ||
                              colors.ember) + "15",
                          borderColor:
                            (WORKOUT_TYPE_COLORS[workout.type] ||
                              colors.ember) + "30",
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.workoutTypeText,
                          {
                            color:
                              WORKOUT_TYPE_COLORS[workout.type] || colors.ember,
                          },
                        ]}
                      >
                        {workout.type?.toUpperCase() || "RIDE"}
                      </Text>
                    </View>
                    <Text style={styles.workoutDuration}>
                      {workout.durationMin} min
                    </Text>
                  </View>
                  <Text style={styles.workoutTitle}>{workout.title}</Text>
                </View>
              </View>

              {/* Power targets + TSS */}
              <View style={styles.workoutMetaRow}>
                {workout.tssTarget != null && (
                  <Text style={styles.workoutMeta}>
                    📊 ~{workout.tssTarget} TSS
                  </Text>
                )}
                {workout.powerTargetLow != null &&
                  workout.powerTargetHigh != null && (
                    <Text
                      style={[
                        styles.workoutMeta,
                        {
                          color:
                            WORKOUT_TYPE_COLORS[workout.type] || colors.ember,
                          fontFamily: fonts.bodySemiBold,
                        },
                      ]}
                    >
                      ⚡ {workout.powerTargetLow}-{workout.powerTargetHigh}w
                    </Text>
                  )}
                {workout.intensityLow != null &&
                  workout.intensityHigh != null && (
                    <Text style={styles.workoutMetaFaint}>
                      IF: {workout.intensityLow.toFixed(2)}-
                      {workout.intensityHigh.toFixed(2)}
                    </Text>
                  )}
              </View>

              <Text style={styles.workoutDesc}>{workout.description}</Text>

              {/* Intervals / workout structure */}
              {workout.intervals && (workout.intervals as any[]).length > 0 && (
                <View style={styles.intervalsCard}>
                  <Text style={styles.intervalsHeader}>WORKOUT STRUCTURE</Text>
                  {(workout.intervals as any[]).map((iv: any, i: number) => {
                    const typeLabel =
                      iv.type === "warmup"
                        ? "🔥 Warm Up"
                        : iv.type === "cooldown"
                          ? "❄️ Cool Down"
                          : iv.type === "work"
                            ? "💥 Work"
                            : iv.type;
                    return (
                      <View key={i} style={styles.intervalRow}>
                        <Text style={styles.intervalType}>{typeLabel}</Text>
                        <Text style={styles.intervalDur}>
                          {iv.duration} min
                        </Text>
                        {iv.power != null && (
                          <Text
                            style={[
                              styles.intervalPower,
                              {
                                color:
                                  WORKOUT_TYPE_COLORS[workout.type] ||
                                  colors.ember,
                              },
                            ]}
                          >
                            {Math.round(iv.power * 100)}% FTP
                          </Text>
                        )}
                        {iv.reps > 1 && (
                          <Text style={styles.intervalReps}>×{iv.reps}</Text>
                        )}
                      </View>
                    );
                  })}
                </View>
              )}

              {workout.coachNote && (
                <Text style={styles.coachNote}>💬 {workout.coachNote}</Text>
              )}

              {/* Skip workout action */}
              {workout.status !== "completed" &&
                workout.status !== "skipped" && (
                  <Pressable
                    onPress={() => handleSkipWorkout(workout.id)}
                    disabled={skipping}
                    style={({ pressed }) => [
                      styles.skipBtn,
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Ionicons
                      name="close-circle-outline"
                      size={14}
                      color={colors.metricHr}
                    />
                    <Text style={styles.skipBtnText}>
                      {skipping ? "Skipping..." : "Skip Workout"}
                    </Text>
                  </Pressable>
                )}
            </View>
          ) : (
            <View style={styles.restDayCard}>
              <Text style={styles.restDayEmoji}>🌙</Text>
              <Text style={styles.restDayText}>
                No workout scheduled. Recovery is where adaptation happens —
                your body is building the fitness you earned.
              </Text>
              {upcoming.length > 0 && (
                <View style={styles.nextUpSection}>
                  <Text style={styles.nextUpLabel}>
                    NEXT UP — {DAY_NAMES[upcoming[0].dayOfWeek]}{" "}
                    {new Date(upcoming[0].date).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </Text>
                  <Text style={styles.nextUpTitle}>{upcoming[0].title}</Text>
                  <Text style={styles.nextUpMeta}>
                    {upcoming[0].durationMin} min · {upcoming[0].type}
                    {upcoming[0].powerTargetLow && upcoming[0].powerTargetHigh
                      ? ` · ${upcoming[0].powerTargetLow}-${upcoming[0].powerTargetHigh}w`
                      : ""}
                  </Text>
                </View>
              )}
            </View>
          )}
        </FadeIn>

        {/* ── Week Progress ── */}
        {wp && (
          <FadeIn delay={120}>
            <SectionHeader>This Week</SectionHeader>
            <View style={styles.weekGrid}>
              <View style={styles.weekCell}>
                <Text style={styles.weekCellLabel}>COMPLIANCE</Text>
                <Text
                  style={[
                    styles.weekCellValue,
                    {
                      color:
                        wp.compliancePct >= 80
                          ? colors.positive
                          : wp.compliancePct >= 50
                            ? colors.warning
                            : colors.metricHr,
                    },
                  ]}
                >
                  {wp.compliancePct}%
                </Text>
              </View>
              <View style={styles.weekCell}>
                <Text style={styles.weekCellLabel}>WORKOUTS</Text>
                <Text style={styles.weekCellValue}>
                  {wp.completedWorkouts}/{wp.scheduledWorkouts}
                </Text>
              </View>
              <View style={styles.weekCell}>
                <Text style={styles.weekCellLabel}>HOURS</Text>
                <Text style={styles.weekCellValue}>
                  {wp.hoursActual.toFixed(1)}/{wp.hoursTarget}
                </Text>
              </View>
              <View style={styles.weekCell}>
                <Text style={styles.weekCellLabel}>TSS</Text>
                <Text style={styles.weekCellValue}>
                  {wp.tssActual}/{wp.tssTarget}
                </Text>
              </View>
            </View>
          </FadeIn>
        )}

        {/* ── Ride Streak ── */}
        {data.streak && (
          <FadeIn delay={140}>
            <SectionHeader accentColor={colors.warning}>
              🔥 Ride Streak
            </SectionHeader>
            <View style={styles.streakCard}>
              <View style={styles.streakRow}>
                <View style={styles.streakCell}>
                  <Text
                    style={[
                      styles.streakValue,
                      {
                        color:
                          data.streak.current >= 7
                            ? colors.positive
                            : data.streak.current >= 3
                              ? colors.warning
                              : data.streak.current > 0
                                ? colors.cyan
                                : colors.steelDark,
                      },
                    ]}
                  >
                    {data.streak.current}
                  </Text>
                  <Text style={styles.streakLabel}>CURRENT</Text>
                </View>
                <View style={styles.streakDivider} />
                <View style={styles.streakCell}>
                  <Text style={[styles.streakValue, { color: colors.chalk }]}>
                    {data.streak.longest}
                  </Text>
                  <Text style={styles.streakLabel}>BEST</Text>
                </View>
                <View style={styles.streakDivider} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.streakMsg}>
                    {data.streak.current >= 14
                      ? "Legendary. You're in rare territory."
                      : data.streak.current >= 7
                        ? "One week strong. Compound interest is real."
                        : data.streak.current >= 3
                          ? "Streak alive. Keep going."
                          : data.streak.current > 0
                            ? "It begins. Ride tomorrow to keep it."
                            : "Ride today to start your streak."}
                  </Text>
                </View>
              </View>
            </View>
          </FadeIn>
        )}

        {/* ── Nutrition & Fuel ── */}
        {nutritionSnap && (
          <FadeIn delay={150}>
            <SectionHeader accentColor={colors.positive}>
              🍽 Nutrition & Fuel
            </SectionHeader>
            <View style={coachNutStyles.card}>
              <View style={coachNutStyles.row}>
                <View style={coachNutStyles.cell}>
                  <Text style={coachNutStyles.cellVal}>
                    {nutritionSnap.today.calories.toLocaleString()}
                  </Text>
                  <Text style={coachNutStyles.cellLbl}>Eaten</Text>
                </View>
                <View style={coachNutStyles.divider} />
                <View style={coachNutStyles.cell}>
                  <Text
                    style={[coachNutStyles.cellVal, { color: colors.cyan }]}
                  >
                    {nutritionSnap.today.caloriesBurned.toLocaleString()}
                  </Text>
                  <Text style={coachNutStyles.cellLbl}>Burned</Text>
                </View>
                <View style={coachNutStyles.divider} />
                <View style={coachNutStyles.cell}>
                  <Text style={coachNutStyles.cellVal}>
                    {nutritionSnap.goal.dailyCalorieTarget.toLocaleString()}
                  </Text>
                  <Text style={coachNutStyles.cellLbl}>Target</Text>
                </View>
              </View>
              {/* Progress bar */}
              <View style={coachNutStyles.track}>
                <View
                  style={[
                    coachNutStyles.fill,
                    {
                      width: `${Math.min(Math.round((nutritionSnap.today.calories / nutritionSnap.goal.dailyCalorieTarget) * 100), 100)}%`,
                      backgroundColor:
                        nutritionSnap.today.calories >
                        nutritionSnap.goal.dailyCalorieTarget * 1.1
                          ? colors.danger
                          : colors.positive,
                    },
                  ]}
                />
              </View>
              <View style={coachNutStyles.metaRow}>
                <Text style={coachNutStyles.metaText}>
                  {nutritionSnap.today.mealsLogged} meal
                  {nutritionSnap.today.mealsLogged !== 1 ? "s" : ""} logged
                </Text>
                <Text style={coachNutStyles.metaText}>
                  {nutritionSnap.week.daysLogged}/7 days this week
                </Text>
                {nutritionSnap.week.goalAdherence !== null && (
                  <Text
                    style={[
                      coachNutStyles.metaText,
                      {
                        color:
                          nutritionSnap.week.goalAdherence >= 80
                            ? colors.positive
                            : nutritionSnap.week.goalAdherence >= 60
                              ? colors.warning
                              : colors.danger,
                      },
                    ]}
                  >
                    {nutritionSnap.week.goalAdherence}% adherence
                  </Text>
                )}
              </View>
            </View>
          </FadeIn>
        )}

        {/* ── Upcoming Schedule ── */}
        {upcoming.length > 0 && (
          <FadeIn delay={160}>
            <SectionHeader>Your Schedule</SectionHeader>
            <Stagger stagger={30}>
              {upcoming.slice(0, 5).map((w) => {
                const wc = WORKOUT_TYPE_COLORS[w.type] || colors.cyan;
                const dayName = DAY_NAMES[w.dayOfWeek];
                const dateStr = new Date(w.date).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                });
                const isExpanded = expandedWorkout === w.id;

                return (
                  <Pressable
                    key={w.id}
                    onPress={() => setExpandedWorkout(isExpanded ? null : w.id)}
                    style={styles.scheduleCard}
                  >
                    <View style={styles.scheduleRow}>
                      <View
                        style={[styles.scheduleBar, { backgroundColor: wc }]}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.scheduleTitle} numberOfLines={1}>
                          {w.title}
                        </Text>
                        <Text style={styles.scheduleMeta}>
                          {dayName} {dateStr} · {w.durationMin} min
                          {w.powerTargetLow && w.powerTargetHigh
                            ? ` · ${w.powerTargetLow}-${w.powerTargetHigh}w`
                            : ""}
                          {w.tssTarget ? ` · ~${w.tssTarget} TSS` : ""}
                        </Text>
                      </View>
                      <Text style={[styles.scheduleType, { color: wc }]}>
                        {w.type.toUpperCase()}
                      </Text>
                      <Ionicons
                        name={isExpanded ? "chevron-up" : "chevron-down"}
                        size={14}
                        color={colors.steelDark}
                      />
                    </View>
                    {isExpanded && (
                      <View style={styles.scheduleExpanded}>
                        <Text style={styles.workoutDesc}>{w.description}</Text>
                        {w.coachNote && (
                          <Text style={styles.coachNote}>💬 {w.coachNote}</Text>
                        )}
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </Stagger>
          </FadeIn>
        )}

        {/* ── Goals ── */}
        {goals.length > 0 && (
          <FadeIn delay={200}>
            <SectionHeader>Goals</SectionHeader>
            <Stagger stagger={30}>
              {goals.map((goal) => {
                const gc =
                  goal.progressPct >= 80
                    ? colors.positive
                    : goal.progressPct >= 50
                      ? colors.warning
                      : goal.progressPct >= 25
                        ? colors.cyan
                        : colors.metricHr;
                return (
                  <View key={goal.id} style={styles.goalCard}>
                    <View style={styles.goalTop}>
                      <Text style={styles.goalTitle} numberOfLines={1}>
                        {goal.title}
                      </Text>
                      <Text style={[styles.goalPct, { color: gc }]}>
                        {goal.progressPct}%
                      </Text>
                    </View>
                    <ProgressBar pct={goal.progressPct} color={gc} />
                    {goal.coachTake && (
                      <Text style={styles.goalCoachTake}>{goal.coachTake}</Text>
                    )}
                  </View>
                );
              })}
            </Stagger>
          </FadeIn>
        )}

        {/* ── Weather: Ride or Not? ── */}
        {forecast && forecast.rideAdvice.length > 0 && (
          <FadeIn delay={240}>
            <SectionHeader accentColor={colors.metricEnergy}>
              Ride or Not?
            </SectionHeader>
            <Stagger stagger={30}>
              {forecast.rideAdvice.slice(0, 5).map((adv, i) => {
                const day = forecast.days.find((d) => d.date === adv.date);
                const vc = VERDICT_CONFIG[adv.verdict] || VERDICT_CONFIG.decent;
                return (
                  <View
                    key={adv.date}
                    style={[styles.weatherCard, { borderLeftColor: vc.color }]}
                  >
                    <View style={styles.weatherTop}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.weatherDay}>{adv.dayLabel}</Text>
                        {day && (
                          <Text style={styles.weatherTemp}>
                            {WEATHER_EMOJI[day.condition] || "🌤️"}{" "}
                            {Math.round(day.tempHigh)}°/
                            {Math.round(day.tempLow)}°
                            {day.precipProb > 20
                              ? `  💧${day.precipProb}%`
                              : ""}
                            {day.windSpeedMax > 15
                              ? `  💨${Math.round(day.windSpeedMax)}mph`
                              : ""}
                          </Text>
                        )}
                      </View>
                      <View
                        style={[
                          styles.verdictBadge,
                          { borderColor: vc.color + "40" },
                        ]}
                      >
                        <Text style={[styles.verdictText, { color: vc.color }]}>
                          {vc.label}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.weatherMsg} numberOfLines={2}>
                      {adv.message}
                    </Text>
                  </View>
                );
              })}
            </Stagger>
          </FadeIn>
        )}

        {/* ── Plan Summary ── */}
        {plan && (
          <FadeIn delay={260}>
            <SectionHeader>Training Plan</SectionHeader>
            <View style={styles.planCard}>
              <View style={styles.planRow}>
                <ScoreRing
                  score={progressPct}
                  size={68}
                  strokeWidth={4}
                  label={`WK ${plan.weekCurrent}\nOF ${plan.weekCount}`}
                  delay={400}
                  accentColor={colors.cyan}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.planName}>{plan.name}</Text>
                  <View style={styles.planMetaRow}>
                    <Text style={styles.planPhase}>{plan.phase}</Text>
                    <Text style={styles.planMetaDot}>·</Text>
                    <Text style={styles.planMetaText}>{plan.methodology}</Text>
                  </View>
                </View>
              </View>
              <View style={styles.planTargetGrid}>
                <View style={styles.planTargetCell}>
                  <Text style={styles.planTargetLabel}>WEEKLY HRS</Text>
                  <Text style={styles.planTargetValue}>
                    {plan.weeklyHoursTarget}h
                  </Text>
                </View>
                <View style={styles.planTargetCell}>
                  <Text style={styles.planTargetLabel}>WEEKLY TSS</Text>
                  <Text style={styles.planTargetValue}>
                    {plan.weeklyTssTarget}
                  </Text>
                </View>
                <View style={styles.planTargetCell}>
                  <Text style={styles.planTargetLabel}>FTP TARGET</Text>
                  <Text style={styles.planTargetValue}>
                    {plan.ftpTarget ? `${plan.ftpTarget}w` : "—"}
                  </Text>
                </View>
              </View>
              <Text style={styles.planSummary} numberOfLines={4}>
                {plan.summary}
              </Text>

              {/* Generate New Plan */}
              <Pressable
                onPress={handleCreatePlan}
                disabled={creatingPlan}
                style={({ pressed }) => [
                  styles.newPlanBtn,
                  pressed && { opacity: 0.7 },
                  creatingPlan && { opacity: 0.5 },
                ]}
              >
                <Ionicons
                  name="refresh-outline"
                  size={13}
                  color={colors.steel}
                />
                <Text style={styles.newPlanBtnText}>
                  {creatingPlan ? "Generating..." : "Generate New Plan"}
                </Text>
              </Pressable>
            </View>
          </FadeIn>
        )}

        {/* ── Coach Messages ── */}
        {allMessages.length > 0 && (
          <FadeIn delay={280}>
            <SectionHeader>From Your Coach</SectionHeader>
            <Stagger stagger={35}>
              {messages.map((msg) => {
                const accent =
                  MSG_TYPE_ACCENT[msg.type] ||
                  MOOD_COLORS[msg.mood] ||
                  colors.lineStrong;
                const isMsgExpanded = expandedMsg === msg.id;
                return (
                  <Pressable
                    key={msg.id}
                    onPress={() => {
                      setExpandedMsg(isMsgExpanded ? null : msg.id);
                      if (!msg.read) handleMarkRead(msg.id);
                    }}
                    style={[styles.msgCard, { borderLeftColor: accent }]}
                  >
                    <View style={styles.msgHeaderRow}>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          flex: 1,
                          gap: 6,
                        }}
                      >
                        <Text style={styles.msgTitle} numberOfLines={1}>
                          {msg.title}
                        </Text>
                        {!msg.read && (
                          <View
                            style={[
                              styles.unreadDot,
                              { backgroundColor: accent },
                            ]}
                          />
                        )}
                      </View>
                      <Text style={styles.msgDate}>
                        {fmtDate(msg.createdAt)}
                      </Text>
                    </View>
                    <Text
                      style={styles.msgBody}
                      numberOfLines={isMsgExpanded ? undefined : 3}
                    >
                      {msg.body}
                    </Text>
                    {msg.technique && TECHNIQUE_LABELS[msg.technique] && (
                      <View
                        style={{
                          marginTop: 8,
                          paddingTop: 8,
                          borderTopWidth: 1,
                          borderTopColor: colors.line,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <View
                          style={{
                            alignSelf: "flex-start",
                            borderWidth: 1,
                            borderColor:
                              TECHNIQUE_LABELS[msg.technique].color + "40",
                            backgroundColor:
                              TECHNIQUE_LABELS[msg.technique].color + "18",
                            borderRadius: 4,
                            paddingHorizontal: 8,
                            paddingVertical: 4,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 10,
                              fontFamily: fonts.bodyBold,
                              color: TECHNIQUE_LABELS[msg.technique].color,
                              textTransform: "uppercase",
                              letterSpacing: 0.6,
                            }}
                          >
                            {TECHNIQUE_LABELS[msg.technique].label}
                          </Text>
                        </View>
                        <Text
                          style={{
                            fontSize: 10,
                            fontFamily: fonts.body,
                            color: colors.steelDark,
                            fontStyle: "italic",
                          }}
                        >
                          coaching technique
                        </Text>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </Stagger>
            {allMessages.length > 3 && (
              <Pressable
                onPress={() => setShowAllMsgs(!showAllMsgs)}
                style={styles.showMoreBtn}
              >
                <Text style={styles.showMoreText}>
                  {showAllMsgs
                    ? "Show less"
                    : `Show ${allMessages.length - 3} older messages`}
                </Text>
              </Pressable>
            )}
          </FadeIn>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg0 },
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
    borderRadius: radius.lg,
    padding: 14,
  },
  statusHeroRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  moodCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  statusHeadline: {
    fontFamily: fonts.display,
    fontSize: 17,
    color: colors.chalk,
  },
  statusSubtext: { fontFamily: fonts.bodyMedium, fontSize: 13, marginTop: 2 },
  statusMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  statusMetaText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 9,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  statusDot: { fontSize: 8, color: colors.steelDark },
  statusMetaPhase: {
    fontFamily: fonts.bodyBold,
    fontSize: 9,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },

  // Motivate
  motivateBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: colors.ember + "40",
    borderRadius: radius.md,
    paddingHorizontal: 9,
    paddingVertical: 5,
    backgroundColor: colors.ember + "10",
  },
  motivateBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    color: colors.ember,
    letterSpacing: 0.3,
  },
  cooldownText: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.steelDark,
    marginTop: 8,
  },

  // Workout
  workoutCard: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderLeftWidth: 3,
    borderLeftColor: colors.ember,
    borderRadius: radius.lg,
    padding: 14,
  },
  workoutTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 8,
  },
  workoutIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  workoutTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  workoutTypeBadge: {
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
  },
  workoutTypeText: {
    fontFamily: fonts.bodyBold,
    fontSize: 9,
    letterSpacing: 1,
  },
  workoutDuration: {
    fontFamily: fonts.display,
    fontSize: 15,
    color: colors.steelLight,
  },
  workoutTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    color: colors.chalk,
  },
  workoutMetaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 6,
  },
  workoutMeta: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.steelLight,
  },
  workoutMetaFaint: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.steelDark,
  },
  workoutDesc: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.steelLight,
    lineHeight: 19,
    marginTop: 4,
  },
  coachNote: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.steel,
    fontStyle: "italic",
    marginTop: 8,
  },

  // Intervals
  intervalsCard: {
    backgroundColor: colors.bg1,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 10,
    marginTop: 10,
    gap: 5,
  },
  intervalsHeader: {
    fontFamily: fonts.bodyBold,
    fontSize: 9,
    color: colors.steel,
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  intervalRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  intervalType: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.steel,
    width: 84,
  },
  intervalDur: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: colors.chalk,
  },
  intervalPower: { fontFamily: fonts.bodySemiBold, fontSize: 12 },
  intervalReps: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    color: colors.ember,
  },

  // Rest day
  restDayCard: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: 16,
  },
  restDayEmoji: { fontSize: 28, marginBottom: 8 },
  restDayText: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.steelLight,
    lineHeight: 19,
  },
  nextUpSection: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    marginTop: 12,
    paddingTop: 12,
  },
  nextUpLabel: {
    fontFamily: fonts.bodyBold,
    fontSize: 9,
    color: colors.steel,
    letterSpacing: 1,
  },
  nextUpTitle: {
    fontFamily: fonts.display,
    fontSize: 16,
    color: colors.chalk,
    marginTop: 4,
  },
  nextUpMeta: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.steelDark,
    marginTop: 2,
  },

  // Week progress
  weekGrid: {
    flexDirection: "row",
    borderRadius: radius.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.line,
  },
  weekCell: {
    flex: 1,
    backgroundColor: colors.panel3,
    padding: 10,
    alignItems: "center",
  },
  weekCellLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 9,
    color: colors.steel,
    letterSpacing: 1,
  },
  weekCellValue: {
    fontFamily: fonts.display,
    fontSize: 16,
    color: colors.chalk,
    marginTop: 3,
  },

  // Schedule
  scheduleCard: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    overflow: "hidden",
    marginBottom: 6,
  },
  scheduleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  scheduleBar: { width: 3, height: 28, borderRadius: 2 },
  scheduleTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.chalk,
  },
  scheduleMeta: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.steelDark,
    marginTop: 1,
  },
  scheduleType: { fontFamily: fonts.bodyBold, fontSize: 9, letterSpacing: 0.8 },
  scheduleExpanded: {
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 10,
  },

  // Goals
  goalCard: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 6,
    gap: 6,
  },
  goalTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  goalTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.chalk,
    flex: 1,
    marginRight: 8,
  },
  goalPct: { fontFamily: fonts.display, fontSize: 14 },
  goalCoachTake: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.steelDark,
    fontStyle: "italic",
    marginTop: 2,
  },

  // Weather
  weatherCard: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderLeftWidth: 2,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 6,
  },
  weatherTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  weatherDay: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.chalk,
  },
  weatherTemp: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.steelLight,
    marginTop: 1,
  },
  verdictBadge: {
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  verdictText: { fontFamily: fonts.bodyBold, fontSize: 8, letterSpacing: 1 },
  weatherMsg: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.steel,
    lineHeight: 18,
  },

  // Plan
  planCard: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: 14,
  },
  planRow: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  planName: { fontFamily: fonts.display, fontSize: 17, color: colors.chalk },
  planPhase: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.cyan,
    textTransform: "capitalize",
    letterSpacing: 0.3,
  },
  planMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 3,
  },
  planMetaDot: { fontSize: 8, color: colors.steelDark },
  planMetaText: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.steelDark,
  },
  planTargetGrid: {
    flexDirection: "row",
    marginTop: 12,
    borderRadius: radius.md,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.line,
  },
  planTargetCell: {
    flex: 1,
    backgroundColor: colors.bg1,
    padding: 8,
    alignItems: "center",
  },
  planTargetLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 9,
    color: colors.steel,
    letterSpacing: 1,
  },
  planTargetValue: {
    fontFamily: fonts.display,
    fontSize: 15,
    color: colors.chalk,
    marginTop: 2,
  },
  planSummary: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.steelLight,
    lineHeight: 19,
    marginTop: 10,
  },

  // Messages
  msgCard: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderLeftWidth: 2,
    borderRadius: radius.lg,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  msgHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 3,
  },
  msgTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.chalk,
    flex: 1,
    marginRight: 8,
  },
  msgDate: { fontFamily: fonts.body, fontSize: 11, color: colors.steelDark },
  msgBody: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.steelLight,
    lineHeight: 19,
  },
  unreadDot: { width: 6, height: 6, borderRadius: 3 },
  showMoreBtn: {
    paddingVertical: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.panel3,
    marginTop: 4,
  },
  showMoreText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: colors.steel,
    letterSpacing: 0.3,
  },

  // Empty
  emptyCard: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: 24,
    alignItems: "center",
    marginTop: spacing.xl,
  },
  emptyTitle: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.chalk,
    marginTop: 16,
  },
  emptyBody: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.steelLight,
    textAlign: "center",
    lineHeight: 19,
    marginTop: 8,
  },
  emptyBadge: {
    marginTop: 16,
    backgroundColor: colors.panel2,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  emptyBadgeText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.cyan,
    letterSpacing: 0.3,
  },

  // Skip workout button
  skipBtn: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    gap: 6,
    marginTop: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.panel2,
  },
  skipBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    color: colors.metricHr,
    textTransform: "uppercase" as const,
    letterSpacing: 0.5,
  },

  // Generate new plan button
  newPlanBtn: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    gap: 6,
    marginTop: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.panel2,
  },
  newPlanBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    color: colors.steel,
    textTransform: "uppercase" as const,
    letterSpacing: 0.5,
  },

  // Streak
  streakCard: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: 14,
  },
  streakRow: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 16,
  },
  streakCell: {
    alignItems: "center" as const,
  },
  streakValue: {
    fontFamily: fonts.display,
    fontSize: 24,
  },
  streakLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 9,
    color: colors.steel,
    letterSpacing: 0.8,
    marginTop: 2,
  },
  streakDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.line,
  },
  streakMsg: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.steelLight,
    lineHeight: 17,
  },
});

const coachNutStyles = StyleSheet.create({
  card: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: 14,
    gap: 10,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  cell: { flex: 1, alignItems: "center" },
  divider: { width: 1, height: 24, backgroundColor: colors.line },
  cellVal: {
    fontFamily: fonts.display,
    fontSize: 16,
    color: colors.chalk,
  },
  cellLbl: {
    fontFamily: fonts.body,
    fontSize: 9,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginTop: 2,
  },
  track: {
    height: 5,
    backgroundColor: "#1a1a1a",
    borderRadius: 3,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 3,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  metaText: {
    fontFamily: fonts.body,
    fontSize: 10,
    color: colors.steel,
  },
});
