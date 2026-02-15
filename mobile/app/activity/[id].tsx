import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CompareBar } from "../../src/components/ui/AnimatedBar";
import { FadeIn, Stagger } from "../../src/components/ui/AnimatedView";
import { IntensityZoneBar } from "../../src/components/ui/IntensityZones";
import { RouteMap } from "../../src/components/ui/RouteMap";
import { ScoreRing } from "../../src/components/ui/ScoreRing";
import { SectionHeader } from "../../src/components/ui/SectionHeader";
import { ShimmerList } from "../../src/components/ui/Shimmer";
import { apiFetch } from "../../src/lib/api";
import {
  fmtDate,
  fmtDistance,
  fmtDistanceUnit,
  fmtDuration,
  fmtElevation,
  fmtElevationUnit,
  fmtSpeed,
  fmtSpeedUnit,
} from "../../src/lib/format";
import { colors, fonts, radius, spacing } from "../../src/lib/theme";

const SCREEN_W = Dimensions.get("window").width;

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
  trainer: boolean;
  elevHigh: number | null;
  elevLow: number | null;
  averageTemp: number | null;
  mapSummaryPolyline: string | null;
  mapPolyline: string | null;
}

const STRAVA_COLOR = "#FC4C02";
const WHOOP_COLOR = "#44B4A6";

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
  movingRatio: number;
}

interface RideWeatherReport {
  weather: {
    condition: string;
    tempHigh: number;
    tempLow: number;
    precipProb: number;
    windSpeedMax: number;
    humidity: number;
  };
  tempDisplay: { high: string; low: string; unit: string };
  windDisplay: { speed: string; gust: string; unit: string; direction: string };
  summary: string;
}

const WEATHER_EMOJI: Record<string, string> = {
  clear: "\u2600\ufe0f",
  partly_cloudy: "\u26c5",
  overcast: "\u2601\ufe0f",
  fog: "\ud83c\udf2b\ufe0f",
  drizzle: "\ud83c\udf26\ufe0f",
  rain: "\ud83c\udf27\ufe0f",
  heavy_rain: "\ud83c\udf27\ufe0f",
  snow: "\u2744\ufe0f",
  freezing: "\ud83e\udd76",
  thunderstorm: "\u26c8\ufe0f",
};

// ════════════════════════════════════════════════════════════════
// SPORT CONFIG
// ════════════════════════════════════════════════════════════════

const SPORT_LABELS: Record<string, string> = {
  Ride: "Road",
  MountainBikeRide: "MTB",
  GravelRide: "Gravel",
  EBikeRide: "E-Bike",
  EMountainBikeRide: "E-MTB",
  VirtualRide: "Virtual",
};

const RIDE_TYPE_COLORS: Record<string, string> = {
  recovery: "#3a5a3a",
  endurance: colors.cyan,
  tempo: colors.metricTime,
  threshold: colors.metricHr,
  race: "#c060ff",
};

const INSIGHT_COLORS: Record<
  string,
  { bg: string; border: string; text: string }
> = {
  positive: { bg: "#071215", border: colors.cyan, text: "#8edbe8" },
  improvement: { bg: "#120f07", border: "#e8b84d", text: "#d4b878" },
  neutral: { bg: "#0e0e10", border: colors.steelDark, text: "#aaa" },
};

// ════════════════════════════════════════════════════════════════
// SUB-COMPONENTS
// ════════════════════════════════════════════════════════════════

function MetricBox({
  label,
  value,
  unit,
  color,
}: {
  label: string;
  value: string;
  unit?: string;
  color?: string;
}) {
  return (
    <View style={metricBoxStyles.box}>
      <Text style={metricBoxStyles.label}>{label}</Text>
      <Text style={[metricBoxStyles.value, color ? { color } : null]}>
        {value}
        {unit ? <Text style={metricBoxStyles.unit}> {unit}</Text> : null}
      </Text>
    </View>
  );
}

const metricBoxStyles = StyleSheet.create({
  box: {
    backgroundColor: colors.panel3,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: "center",
  },
  label: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  value: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.chalk,
    marginTop: 2,
  },
  unit: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.steelDark,
  },
});

function TagPills({ tags }: { tags: RideTag[] }) {
  if (!tags.length) return null;
  return (
    <View style={tagStyles.container}>
      {tags.map((t) => (
        <View
          key={t.label}
          style={[
            tagStyles.pill,
            { borderColor: t.color + "30", backgroundColor: t.color + "10" },
          ]}
        >
          <Text style={[tagStyles.text, { color: t.color }]}>{t.label}</Text>
        </View>
      ))}
    </View>
  );
}

const tagStyles = StyleSheet.create({
  container: { flexDirection: "row", flexWrap: "wrap", gap: 5, marginTop: 10 },
  pill: {
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  text: {
    fontFamily: fonts.bodyBold,
    fontSize: 8,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
});

function FitnessImpactCard({ impact }: { impact: FitnessImpact }) {
  const items = [
    {
      label: "Fitness",
      before: impact.ctlBefore,
      after: impact.ctlAfter,
      upGood: true,
    },
    {
      label: "Fatigue",
      before: impact.atlBefore,
      after: impact.atlAfter,
      upGood: false,
    },
    {
      label: "Form",
      before: impact.tsbBefore,
      after: impact.tsbAfter,
      upGood: true,
    },
  ];
  return (
    <View style={impactStyles.grid}>
      {items.map((item) => {
        const delta = Math.round((item.after - item.before) * 10) / 10;
        const isUp = delta > 0;
        const color = item.upGood
          ? isUp
            ? colors.positive
            : colors.warning
          : isUp
            ? colors.warning
            : colors.positive;
        const arrow = isUp ? "▲" : delta < 0 ? "▼" : "—";
        return (
          <View key={item.label} style={impactStyles.cell}>
            <Text style={impactStyles.cellLabel}>{item.label}</Text>
            <Text style={impactStyles.cellBefore}>
              {item.before.toFixed(1)}
            </Text>
            <Text style={[impactStyles.cellArrow, { color }]}>{arrow}</Text>
            <Text style={[impactStyles.cellAfter, { color }]}>
              {item.after.toFixed(1)}
            </Text>
            <Text style={[impactStyles.cellDelta, { color }]}>
              {isUp ? "+" : ""}
              {delta.toFixed(1)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const impactStyles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    gap: 1,
    backgroundColor: "#1a1a1a",
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  cell: {
    flex: 1,
    backgroundColor: colors.panel3,
    paddingVertical: 10,
    alignItems: "center",
  },
  cellLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 9,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  cellBefore: {
    fontFamily: fonts.display,
    fontSize: 13,
    color: colors.steelDark,
    marginTop: 4,
  },
  cellArrow: { fontSize: 10, marginVertical: 2 },
  cellAfter: {
    fontFamily: fonts.display,
    fontSize: 16,
  },
  cellDelta: {
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    marginTop: 2,
  },
});

function InsightCard({ ins }: { ins: ActivityInsight }) {
  const c = INSIGHT_COLORS[ins.type] || INSIGHT_COLORS.neutral;
  return (
    <View
      style={[
        insCardStyles.card,
        { backgroundColor: c.bg, borderLeftColor: c.border },
      ]}
    >
      <View style={insCardStyles.row}>
        <Ionicons
          name={
            ins.type === "positive"
              ? "trending-up"
              : ins.type === "improvement"
                ? "alert-circle-outline"
                : "information-circle-outline"
          }
          size={16}
          color={c.text}
          style={{ marginTop: 1 }}
        />
        <View style={{ flex: 1 }}>
          <Text style={[insCardStyles.title, { color: c.text }]}>
            {ins.title}
          </Text>
          <Text style={insCardStyles.body}>{ins.body}</Text>
        </View>
        {ins.metric && (
          <Text style={[insCardStyles.metric, { color: c.text }]}>
            {ins.metric}
          </Text>
        )}
      </View>
    </View>
  );
}

const insCardStyles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: "#1e1e22",
    borderLeftWidth: 2,
    borderRadius: radius.lg,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 6,
  },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  title: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    lineHeight: 19,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.steelLight,
    lineHeight: 18,
    marginTop: 2,
  },
  metric: {
    fontFamily: fonts.display,
    fontSize: 13,
    marginTop: 1,
  },
});

function MetricSection({
  title,
  icon,
  color,
  children,
}: {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  children: React.ReactNode;
}) {
  return (
    <View style={secStyles.container}>
      <View style={secStyles.header}>
        <Ionicons name={icon} size={12} color={color} />
        <Text style={[secStyles.title, { color }]}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

const secStyles = StyleSheet.create({
  container: { marginTop: 16 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginBottom: 8,
  },
  title: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
});

function MetricGrid({
  metrics,
}: {
  metrics: {
    label: string;
    value: string;
    unit?: string;
    highlight?: boolean;
  }[];
}) {
  return (
    <View style={mgStyles.grid}>
      {metrics.map((m) => (
        <View key={m.label} style={mgStyles.cell}>
          <Text style={mgStyles.label}>{m.label}</Text>
          <Text
            style={[
              mgStyles.value,
              m.highlight ? { color: colors.chalk } : null,
            ]}
          >
            {m.value}
            {m.unit ? <Text style={mgStyles.unit}> {m.unit}</Text> : null}
          </Text>
        </View>
      ))}
    </View>
  );
}

const mgStyles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 1,
    backgroundColor: "#1a1a1a",
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  cell: {
    width: "49%",
    flexGrow: 1,
    backgroundColor: colors.panel3,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  label: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 9,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  value: {
    fontFamily: fonts.display,
    fontSize: 16,
    color: colors.chalkSoft,
    marginTop: 2,
  },
  unit: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.steelDark,
  },
});

// ════════════════════════════════════════════════════════════════
// MAIN PAGE
// ════════════════════════════════════════════════════════════════

export default function ActivityDetailPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [activity, setActivity] = useState<Activity | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [weather, setWeather] = useState<RideWeatherReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      apiFetch<{ activity: Activity }>(`/api/activities/${id}`),
      apiFetch<{ analysis: Analysis }>(`/api/insights/activity/${id}`).catch(
        () => null,
      ),
    ])
      .then(([actData, insData]) => {
        setActivity(actData.activity);
        if (insData) setAnalysis(insData.analysis);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
    // Fetch weather separately (non-blocking)
    apiFetch<{ weather: RideWeatherReport | null }>(
      `/api/weather/activity/${id}`,
    )
      .then((r) => {
        if (r?.weather) setWeather(r.weather);
      })
      .catch(() => {});
  }, [id]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.backRow}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="arrow-back" size={22} color={colors.chalk} />
          </Pressable>
        </View>
        <View style={{ padding: spacing.lg }}>
          <ShimmerList count={4} />
        </View>
      </SafeAreaView>
    );
  }

  if (error || !activity) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.backRow}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="arrow-back" size={22} color={colors.chalk} />
          </Pressable>
        </View>
        <View style={styles.errorContainer}>
          <Ionicons
            name="alert-circle-outline"
            size={32}
            color={colors.steelDark}
          />
          <Text style={styles.errorText}>Activity not found</Text>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.errorLink}>Back to feed</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const a = activity;
  const an = analysis;
  const hasMap = !!(a.mapSummaryPolyline || a.mapPolyline) && !a.trainer;
  const rideTypeColor = an
    ? RIDE_TYPE_COLORS[an.rideType] || colors.steelDark
    : colors.steelDark;

  // Build metric sections
  const primaryMetrics: {
    label: string;
    value: string;
    unit?: string;
    highlight?: boolean;
  }[] = [{ label: "Elapsed Time", value: fmtDuration(a.elapsedTime) }];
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
  if (a.prCount > 0)
    primaryMetrics.push({
      label: "PRs",
      value: a.prCount.toString(),
      highlight: true,
    });
  if (a.achievementCount > 0)
    primaryMetrics.push({
      label: "Achievements",
      value: a.achievementCount.toString(),
    });

  const powerMetrics: typeof primaryMetrics = [];
  if (a.averageWatts) {
    powerMetrics.push({
      label: "Avg Power",
      value: Math.round(a.averageWatts).toString(),
      unit: "w",
      highlight: true,
    });
    if (a.weightedAverageWatts)
      powerMetrics.push({
        label: "NP",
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
    powerMetrics.push({
      label: "Power Meter",
      value: a.deviceWatts ? "Yes" : "Est.",
    });
  }

  const hrMetrics: typeof primaryMetrics = [];
  if (a.hasHeartrate && a.averageHeartrate) {
    hrMetrics.push({
      label: "Avg HR",
      value: Math.round(a.averageHeartrate).toString(),
      unit: "bpm",
      highlight: true,
    });
    if (a.maxHeartrate)
      hrMetrics.push({
        label: "Max HR",
        value: Math.round(a.maxHeartrate).toString(),
        unit: "bpm",
      });
  }

  const speedMetrics: typeof primaryMetrics = [];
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
      label: "Cadence",
      value: Math.round(a.averageCadence).toString(),
      unit: "rpm",
    });

  const elevMetrics: typeof primaryMetrics = [
    {
      label: "Total Gain",
      value: fmtElevation(a.totalElevationGain),
      unit: fmtElevationUnit(),
    },
  ];
  if (a.elevHigh != null)
    elevMetrics.push({
      label: "Max Elev",
      value: fmtElevation(a.elevHigh),
      unit: fmtElevationUnit(),
    });
  if (a.elevLow != null)
    elevMetrics.push({
      label: "Min Elev",
      value: fmtElevation(a.elevLow),
      unit: fmtElevationUnit(),
    });

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Back button */}
        <View style={styles.backRow}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            style={({ pressed }) => [
              styles.backBtn,
              pressed && { opacity: 0.6 },
            ]}
          >
            <Ionicons name="arrow-back" size={20} color={colors.chalk} />
            <Text style={styles.backText}>Feed</Text>
          </Pressable>
        </View>

        {/* ═══ HERO WITH MAP ═══ */}
        <FadeIn delay={0}>
          <View style={styles.heroCard}>
            {hasMap && (
              <View style={styles.heroMap}>
                <RouteMap
                  polyline={(a.mapPolyline || a.mapSummaryPolyline)!}
                  width={SCREEN_W - spacing.lg * 2 - 2}
                  height={180}
                  strokeWidth={2.5}
                  padding={16}
                  strokeColor={rideTypeColor}
                />
              </View>
            )}

            {/* Hero content */}
            <View style={styles.heroContent}>
              <View style={styles.heroRow}>
                <View style={{ flex: 1 }}>
                  {/* Ride type badge */}
                  {an && (
                    <View
                      style={[
                        styles.typeBadge,
                        {
                          borderColor: rideTypeColor + "40",
                          backgroundColor: rideTypeColor + "12",
                        },
                      ]}
                    >
                      <Text
                        style={[styles.typeBadgeText, { color: rideTypeColor }]}
                      >
                        {an.rideLabel}
                      </Text>
                    </View>
                  )}
                  <Text style={styles.heroName}>{a.name}</Text>
                  <View style={styles.heroBadges}>
                    <Text style={styles.heroDate}>
                      {fmtDate(a.startDateLocal)}
                    </Text>
                    {a.sources && a.sources.length > 1 && (
                      <View style={styles.sourceBadgeDetail}>
                        {a.sources.includes("strava") && (
                          <View style={styles.sourceBadgeInner}>
                            <View
                              style={[
                                styles.sourceDotDetail,
                                { backgroundColor: STRAVA_COLOR },
                              ]}
                            />
                            <Text
                              style={[
                                styles.sourceLabelText,
                                { color: STRAVA_COLOR },
                              ]}
                            >
                              Strava
                            </Text>
                          </View>
                        )}
                        <Text style={{ color: "#333", fontSize: 9 }}>+</Text>
                        {a.sources.includes("whoop") && (
                          <View style={styles.sourceBadgeInner}>
                            <View
                              style={[
                                styles.sourceDotDetail,
                                { backgroundColor: WHOOP_COLOR },
                              ]}
                            />
                            <Text
                              style={[
                                styles.sourceLabelText,
                                { color: WHOOP_COLOR },
                              ]}
                            >
                              Whoop
                            </Text>
                          </View>
                        )}
                      </View>
                    )}
                    <View style={styles.sportBadge}>
                      <Text style={styles.sportText}>
                        {SPORT_LABELS[a.sportType] || a.sportType}
                      </Text>
                    </View>
                    {a.prCount > 0 && (
                      <View style={styles.prBadge}>
                        <Ionicons name="star" size={9} color={colors.ember} />
                        <Text style={styles.prText}>
                          {a.prCount} PR{a.prCount > 1 ? "s" : ""}
                        </Text>
                      </View>
                    )}
                  </View>
                  {an && (
                    <Text style={styles.rideDesc} numberOfLines={3}>
                      {an.rideDescription}
                    </Text>
                  )}
                  {an && <TagPills tags={an.tags} />}
                </View>

                {/* Score ring */}
                {an && an.performanceScore > 0 && (
                  <View style={styles.scoreContainer}>
                    <ScoreRing
                      score={an.performanceScore}
                      size={100}
                      strokeWidth={3}
                    />
                  </View>
                )}
              </View>
            </View>
          </View>
        </FadeIn>

        {/* ═══ KEY METRICS STRIP ═══ */}
        <FadeIn delay={100}>
          <View style={styles.keyStrip}>
            <MetricBox
              label="Distance"
              value={fmtDistance(a.distance)}
              unit={fmtDistanceUnit()}
              color={colors.cyan}
            />
            <MetricBox label="Time" value={fmtDuration(a.movingTime)} />
            <MetricBox
              label="Elevation"
              value={fmtElevation(a.totalElevationGain)}
              unit={fmtElevationUnit()}
            />
            <MetricBox
              label="Speed"
              value={a.averageSpeed ? fmtSpeed(a.averageSpeed) : "—"}
              unit={fmtSpeedUnit()}
            />
          </View>
        </FadeIn>

        {/* ═══ WEATHER ═══ */}
        {weather && (
          <FadeIn delay={150}>
            <View style={styles.weatherCard}>
              <View style={styles.weatherRow}>
                <Text style={styles.weatherEmoji}>
                  {WEATHER_EMOJI[weather.weather.condition] ||
                    "\ud83c\udf24\ufe0f"}
                </Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.weatherHeadline}>
                    {weather.tempDisplay.high}°/{weather.tempDisplay.low}°
                    {weather.tempDisplay.unit}
                  </Text>
                  <Text style={styles.weatherDetail}>
                    {weather.windDisplay.speed} {weather.windDisplay.unit}{" "}
                    {weather.windDisplay.direction}
                    {weather.weather.precipProb > 10
                      ? ` · ${weather.weather.precipProb}% rain`
                      : ""}
                    {weather.weather.humidity
                      ? ` · ${weather.weather.humidity}% humidity`
                      : ""}
                  </Text>
                </View>
              </View>
              <Text style={styles.weatherSummary}>{weather.summary}</Text>
            </View>
          </FadeIn>
        )}

        {/* ═══ INTENSITY PROFILE ═══ */}
        {an && an.intensityFactor != null && (
          <FadeIn delay={200}>
            <View style={styles.panel}>
              <SectionHeader accentColor={colors.metricTime}>
                Intensity Profile
              </SectionHeader>
              <IntensityZoneBar
                intensityFactor={an.intensityFactor}
                delay={400}
              />
              <View style={styles.intensityMetrics}>
                {an.intensityFactor != null && (
                  <View style={styles.intensityCell}>
                    <Text style={styles.intensityCellLabel}>IF</Text>
                    <Text style={styles.intensityCellValue}>
                      {an.intensityFactor.toFixed(2)}
                    </Text>
                  </View>
                )}
                {an.tss != null && (
                  <View style={styles.intensityCell}>
                    <Text style={styles.intensityCellLabel}>TSS</Text>
                    <Text style={styles.intensityCellValue}>{an.tss}</Text>
                  </View>
                )}
                {an.normalizedPower != null && (
                  <View style={styles.intensityCell}>
                    <Text style={styles.intensityCellLabel}>NP</Text>
                    <Text style={styles.intensityCellValue}>
                      {an.normalizedPower}w
                    </Text>
                  </View>
                )}
                {an.estimatedFtp != null && (
                  <View style={styles.intensityCell}>
                    <Text style={styles.intensityCellLabel}>FTP</Text>
                    <Text style={styles.intensityCellValue}>
                      {an.estimatedFtp}w
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </FadeIn>
        )}

        {/* ═══ HOW YOU COMPARE ═══ */}
        {an && an.comparisons.length > 0 && (
          <FadeIn delay={300}>
            <SectionHeader accentColor={colors.cyan}>
              How You Compare
            </SectionHeader>
            <Stagger stagger={40} baseDelay={100}>
              {an.comparisons.map((c, i) => (
                <CompareBar
                  key={c.label}
                  label={c.label}
                  thisRide={c.thisRide}
                  yourAvg={c.yourAvg}
                  unit={c.unit}
                  pctDiff={c.pctDiff}
                  type={c.type}
                  delay={i * 80}
                />
              ))}
            </Stagger>
          </FadeIn>
        )}

        {/* ═══ FITNESS IMPACT ═══ */}
        {an && an.fitnessImpact && (
          <FadeIn delay={400}>
            <SectionHeader accentColor={colors.positive}>
              Ride Impact
            </SectionHeader>
            <FitnessImpactCard impact={an.fitnessImpact} />
          </FadeIn>
        )}

        {/* ═══ CADIV ANALYSIS ═══ */}
        {an && an.insights.length > 0 && (
          <FadeIn delay={500}>
            <SectionHeader accentColor="#c060ff">Cadiv Analysis</SectionHeader>
            <Stagger stagger={40}>
              {an.insights.map((ins, i) => (
                <InsightCard key={i} ins={ins} />
              ))}
            </Stagger>
          </FadeIn>
        )}

        {/* ═══ SOURCE COMPARISON (Strava vs Whoop) ═══ */}
        {a.whoopData && a.sources?.includes("strava") && (
          <FadeIn delay={550}>
            <SectionHeader accentColor={WHOOP_COLOR}>
              Source Comparison
            </SectionHeader>
            <View style={styles.comparisonPanel}>
              {/* Header row */}
              <View style={styles.compRow}>
                <Text style={styles.compLabel}>Metric</Text>
                <Text style={[styles.compHeader, { color: STRAVA_COLOR }]}>
                  Strava
                </Text>
                <Text style={[styles.compHeader, { color: WHOOP_COLOR }]}>
                  Whoop
                </Text>
              </View>
              {/* Avg HR */}
              {a.averageHeartrate || a.whoopData.averageHeartRate ? (
                <View style={styles.compRow}>
                  <Text style={styles.compMetric}>Avg HR</Text>
                  <Text
                    style={[
                      styles.compVal,
                      { color: a.averageHeartrate ? STRAVA_COLOR : "#333" },
                    ]}
                  >
                    {a.averageHeartrate
                      ? `${Math.round(a.averageHeartrate)} bpm`
                      : "—"}
                  </Text>
                  <Text
                    style={[
                      styles.compVal,
                      {
                        color: a.whoopData.averageHeartRate
                          ? WHOOP_COLOR
                          : "#333",
                      },
                    ]}
                  >
                    {a.whoopData.averageHeartRate
                      ? `${Math.round(a.whoopData.averageHeartRate)} bpm`
                      : "—"}
                  </Text>
                </View>
              ) : null}
              {/* Max HR */}
              {a.maxHeartrate || a.whoopData.maxHeartRate ? (
                <View style={styles.compRow}>
                  <Text style={styles.compMetric}>Max HR</Text>
                  <Text
                    style={[
                      styles.compVal,
                      { color: a.maxHeartrate ? STRAVA_COLOR : "#333" },
                    ]}
                  >
                    {a.maxHeartrate ? `${Math.round(a.maxHeartrate)} bpm` : "—"}
                  </Text>
                  <Text
                    style={[
                      styles.compVal,
                      {
                        color: a.whoopData.maxHeartRate ? WHOOP_COLOR : "#333",
                      },
                    ]}
                  >
                    {a.whoopData.maxHeartRate
                      ? `${Math.round(a.whoopData.maxHeartRate)} bpm`
                      : "—"}
                  </Text>
                </View>
              ) : null}
              {/* Energy */}
              {a.kilojoules || a.whoopData.kilojoules ? (
                <View style={styles.compRow}>
                  <Text style={styles.compMetric}>Energy</Text>
                  <Text
                    style={[
                      styles.compVal,
                      { color: a.kilojoules ? STRAVA_COLOR : "#333" },
                    ]}
                  >
                    {a.kilojoules ? `${Math.round(a.kilojoules)} kJ` : "—"}
                  </Text>
                  <Text
                    style={[
                      styles.compVal,
                      { color: a.whoopData.kilojoules ? WHOOP_COLOR : "#333" },
                    ]}
                  >
                    {a.whoopData.kilojoules
                      ? `${Math.round(a.whoopData.kilojoules)} kJ`
                      : "—"}
                  </Text>
                </View>
              ) : null}
            </View>
          </FadeIn>
        )}

        {/* ═══ WHOOP DATA (exclusive) ═══ */}
        {a.whoopData && (
          <FadeIn delay={575}>
            <SectionHeader accentColor={WHOOP_COLOR}>Whoop Data</SectionHeader>
            <View style={styles.whoopPanel}>
              <View style={{ flexDirection: "row", gap: 1 }}>
                {a.whoopData.strain != null && (
                  <View style={styles.whoopCell}>
                    <Text
                      style={[styles.whoopCellLabel, { color: WHOOP_COLOR }]}
                    >
                      Strain
                    </Text>
                    <Text style={styles.whoopCellValue}>
                      {a.whoopData.strain.toFixed(1)}
                    </Text>
                  </View>
                )}
                {a.whoopData.percentRecorded != null && (
                  <View style={styles.whoopCell}>
                    <Text
                      style={[styles.whoopCellLabel, { color: WHOOP_COLOR }]}
                    >
                      Recorded
                    </Text>
                    <Text style={styles.whoopCellValue}>
                      {Math.round(a.whoopData.percentRecorded)}%
                    </Text>
                  </View>
                )}
              </View>
              {a.whoopData.zoneDurations &&
                (() => {
                  const zd = a.whoopData!.zoneDurations!;
                  const total = Object.values(zd).reduce((s, v) => s + v, 0);
                  if (total === 0) return null;
                  const zones = [
                    {
                      label: "Z0-1",
                      ms: zd.zone0 + zd.zone1,
                      color: "#2d4a2d",
                    },
                    { label: "Z2", ms: zd.zone2, color: "#38a56e" },
                    { label: "Z3", ms: zd.zone3, color: "#d49040" },
                    { label: "Z4", ms: zd.zone4, color: "#e05555" },
                    { label: "Z5", ms: zd.zone5, color: "#a855f7" },
                  ];
                  return (
                    <View
                      style={{
                        padding: 10,
                        borderTopWidth: 1,
                        borderTopColor: "#1a2a28",
                      }}
                    >
                      <Text
                        style={[
                          styles.whoopCellLabel,
                          { color: WHOOP_COLOR, marginBottom: 6 },
                        ]}
                      >
                        HR Zones
                      </Text>
                      <View
                        style={{
                          flexDirection: "row",
                          height: 8,
                          borderRadius: 4,
                          overflow: "hidden",
                          gap: 1,
                        }}
                      >
                        {zones.map((z, i) => {
                          const pct = (z.ms / total) * 100;
                          return pct > 0 ? (
                            <View
                              key={i}
                              style={{
                                width: `${pct}%` as any,
                                backgroundColor: z.color,
                                height: 8,
                                borderRadius: 2,
                              }}
                            />
                          ) : null;
                        })}
                      </View>
                      <View
                        style={{
                          flexDirection: "row",
                          marginTop: 6,
                          justifyContent: "space-between",
                        }}
                      >
                        {zones.map((z) => (
                          <View key={z.label} style={{ alignItems: "center" }}>
                            <View
                              style={{
                                width: 6,
                                height: 6,
                                borderRadius: 3,
                                backgroundColor: z.color,
                                marginBottom: 2,
                              }}
                            />
                            <Text
                              style={{
                                fontFamily: fonts.bodyBold,
                                fontSize: 8,
                                color: "#888",
                              }}
                            >
                              {z.label}
                            </Text>
                            <Text
                              style={{
                                fontFamily: fonts.display,
                                fontSize: 10,
                                color: colors.chalk,
                              }}
                            >
                              {Math.round(z.ms / 60000)}m
                            </Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  );
                })()}
            </View>
          </FadeIn>
        )}

        {/* ═══ OVERVIEW ═══ */}
        <FadeIn delay={600}>
          <MetricSection
            title="Overview"
            icon="stats-chart-outline"
            color={colors.cyan}
          >
            <MetricGrid metrics={primaryMetrics} />
          </MetricSection>
        </FadeIn>

        {/* ═══ POWER ═══ */}
        {powerMetrics.length > 0 && (
          <FadeIn delay={650}>
            <MetricSection
              title="Power"
              icon="flash-outline"
              color={colors.metricTime}
            >
              <MetricGrid metrics={powerMetrics} />
            </MetricSection>
          </FadeIn>
        )}

        {/* ═══ HEART RATE ═══ */}
        {hrMetrics.length > 0 && (
          <FadeIn delay={700}>
            <MetricSection
              title="Heart Rate"
              icon="heart-outline"
              color={colors.metricHr}
            >
              <MetricGrid metrics={hrMetrics} />
            </MetricSection>
          </FadeIn>
        )}

        {/* ═══ SPEED & CADENCE ═══ */}
        {speedMetrics.length > 0 && (
          <FadeIn delay={750}>
            <MetricSection
              title="Speed & Cadence"
              icon="speedometer-outline"
              color={colors.metricSpeed}
            >
              <MetricGrid metrics={speedMetrics} />
            </MetricSection>
          </FadeIn>
        )}

        {/* ═══ ELEVATION ═══ */}
        <FadeIn delay={800}>
          <MetricSection
            title="Elevation"
            icon="trending-up-outline"
            color={colors.metricElevation}
          >
            <MetricGrid metrics={elevMetrics} />
          </MetricSection>
        </FadeIn>

        {/* ═══ DETAILS ═══ */}
        <FadeIn delay={850}>
          <MetricSection
            title="Details"
            icon="information-circle-outline"
            color={colors.steelDark}
          >
            <MetricGrid
              metrics={[
                {
                  label: "Moving Ratio",
                  value: an
                    ? `${Math.round(an.movingRatio * 100)}%`
                    : `${Math.round((a.movingTime / a.elapsedTime) * 100)}%`,
                },
                ...(a.deviceName
                  ? [{ label: "Device", value: a.deviceName }]
                  : []),
                ...(a.averageTemp != null
                  ? [{ label: "Temp", value: `${Math.round(a.averageTemp)}°C` }]
                  : []),
              ]}
            />
          </MetricSection>
        </FadeIn>
      </ScrollView>
    </SafeAreaView>
  );
}

// ════════════════════════════════════════════════════════════════
// STYLES
// ════════════════════════════════════════════════════════════════

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg0,
  },
  scroll: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.md,
  },
  // Back
  backRow: {
    marginBottom: 4,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
  },
  backText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.steel,
  },
  // Hero
  heroCard: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  heroMap: {
    backgroundColor: "#0a0a0a",
    borderBottomWidth: 1,
    borderBottomColor: "#1a1a1a",
    alignItems: "center",
  },
  heroContent: {
    padding: 14,
  },
  heroRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  typeBadge: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginBottom: 6,
  },
  typeBadgeText: {
    fontFamily: fonts.bodyBold,
    fontSize: 9,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  heroName: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.chalk,
    lineHeight: 26,
  },
  heroBadges: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  heroDate: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.steelDark,
  },
  sportBadge: {
    borderWidth: 1,
    borderColor: colors.steelDark + "40",
    borderRadius: radius.sm,
    paddingHorizontal: 5,
    paddingVertical: 1,
    backgroundColor: colors.panel3,
  },
  sportText: {
    fontFamily: fonts.bodyBold,
    fontSize: 8,
    color: colors.steelDark,
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  prBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    borderWidth: 1,
    borderColor: "#3a1a0f",
    borderRadius: radius.sm,
    paddingHorizontal: 5,
    paddingVertical: 1,
    backgroundColor: "#1a0f09",
  },
  prText: {
    fontFamily: fonts.bodyBold,
    fontSize: 8,
    color: colors.ember,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  rideDesc: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.steelLight,
    lineHeight: 19,
    marginTop: 6,
  },
  scoreContainer: {
    alignItems: "center",
  },
  // Key strip
  keyStrip: {
    flexDirection: "row",
    gap: 1,
    backgroundColor: "#1a1a1a",
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  // Panel
  panel: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: 14,
  },
  intensityMetrics: {
    flexDirection: "row",
    gap: 1,
    backgroundColor: "#1a1a1a",
    borderRadius: radius.md,
    overflow: "hidden",
    marginTop: 10,
  },
  intensityCell: {
    flex: 1,
    backgroundColor: colors.panel3,
    paddingVertical: 7,
    alignItems: "center",
  },
  intensityCellLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 9,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  intensityCellValue: {
    fontFamily: fonts.display,
    fontSize: 14,
    color: colors.chalk,
    marginTop: 2,
  },
  // Error
  errorContainer: {
    alignItems: "center",
    paddingTop: 80,
    gap: 10,
  },
  errorText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.chalk,
  },
  errorLink: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.cyan,
    marginTop: 4,
  },
  // Weather
  weatherCard: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: 12,
  },
  weatherRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  weatherEmoji: {
    fontSize: 24,
  },
  weatherHeadline: {
    fontFamily: fonts.display,
    fontSize: 14,
    color: colors.chalk,
  },
  weatherDetail: {
    fontFamily: fonts.body,
    fontSize: 10,
    color: colors.steelDark,
    marginTop: 1,
  },
  weatherSummary: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.steel,
    lineHeight: 16,
    marginTop: 6,
  },
  // Source badges (detail page)
  sourceBadgeDetail: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: "#222",
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: colors.panel3,
  },
  sourceBadgeInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  sourceDotDetail: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  sourceLabelText: {
    fontFamily: fonts.bodyBold,
    fontSize: 7,
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  // Source comparison
  comparisonPanel: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  compRow: {
    flexDirection: "row",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#1a1a1a",
  },
  compLabel: {
    flex: 1,
    fontFamily: fonts.bodySemiBold,
    fontSize: 9,
    color: "#666",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  compHeader: {
    width: 80,
    textAlign: "center",
    fontFamily: fonts.bodyBold,
    fontSize: 9,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  compMetric: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 12,
    color: "#aaa",
  },
  compVal: {
    width: 80,
    textAlign: "center",
    fontFamily: fonts.display,
    fontSize: 12,
  },
  // Whoop exclusive
  whoopPanel: {
    backgroundColor: "#0d1514",
    borderWidth: 1,
    borderColor: "#1a2a28",
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  whoopCell: {
    flex: 1,
    backgroundColor: colors.panel3,
    paddingVertical: 10,
    alignItems: "center",
  },
  whoopCellLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 9,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  whoopCellValue: {
    fontFamily: fonts.display,
    fontSize: 20,
    color: colors.chalk,
    marginTop: 2,
  },
});
