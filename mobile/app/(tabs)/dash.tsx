import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  Dimensions,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { Easing, FadeIn as RNFadeIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { RouteMap } from "../../src/components/ui/RouteMap";
import { ShimmerList } from "../../src/components/ui/Shimmer";
import { useAuth } from "../../src/contexts/AuthContext";
import { apiFetch, apiPost } from "../../src/lib/api";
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

interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  meta: { provider?: string; count?: number } | null;
  read: boolean;
  createdAt: string;
}

interface Activity {
  id: string;
  sources?: ("strava" | "whoop")[];
  name: string;
  sportType: string;
  distance: number;
  movingTime: number;
  totalElevationGain: number;
  startDateLocal: string;
  averageWatts?: number;
  weightedAverageWatts?: number;
  averageHeartrate?: number;
  averageSpeed?: number;
  averageCadence?: number;
  kilojoules?: number;
  prCount?: number;
  mapSummaryPolyline?: string;
  trainer?: boolean;
  cadivInsight?: { text: string; type: string };
  rideType?: string | null;
  strain?: number | null;
  scoreState?: string | null;
  zoneDurations?: {
    zone0: number;
    zone1: number;
    zone2: number;
    zone3: number;
    zone4: number;
    zone5: number;
  } | null;
}

const STRAVA_COLOR = "#FC4C02";
const WHOOP_COLOR = "#44B4A6";

interface RideWeatherReport {
  weather: {
    condition: string;
    tempHigh: number;
    tempLow: number;
    precipProb: number;
    windSpeedMax: number;
  };
  tempDisplay: { high: string; low: string; unit: string };
  windDisplay: { speed: string; gust: string; unit: string; direction: string };
  summary: string;
}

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

const SCREEN_W = Dimensions.get("window").width;
const CARD_MAP_W = SCREEN_W - spacing.lg * 2 - 2; // minus card border

interface FeedResponse {
  activities: Activity[];
  pagination: { page: number; totalPages: number; total: number };
}

// ---- Metric config matching web client ----
const METRIC_COLORS: Record<string, string> = {
  Distance: colors.cyan,
  Time: colors.metricTime,
  Elevation: colors.metricElevation,
  Power: colors.metricPower,
  NP: colors.metricPower,
  HR: colors.metricHr,
  Speed: colors.metricSpeed,
  Cadence: colors.metricCadence,
  Energy: colors.metricEnergy,
};

const METRIC_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  Distance: "trending-up-outline",
  Time: "time-outline",
  Elevation: "caret-up-outline",
  Power: "flash-outline",
  NP: "flash-outline",
  HR: "heart-outline",
  Speed: "speedometer-outline",
  Cadence: "sync-outline",
  Energy: "flame-outline",
};

const SPORT_LABELS: Record<string, string> = {
  Ride: "Road",
  MountainBikeRide: "MTB",
  GravelRide: "Gravel",
  EBikeRide: "E-Bike",
  EMountainBikeRide: "E-MTB",
  VirtualRide: "Virtual",
  Velodrome: "Track",
  Handcycle: "Handcycle",
};

const SPORT_COLORS: Record<string, string> = {
  MountainBikeRide: "#8b6e4e",
  EMountainBikeRide: "#8b6e4e",
  GravelRide: "#7a8b6e",
  VirtualRide: "#6e7a8b",
  EBikeRide: "#8b6e8b",
};

function sportColor(s: string): string {
  return SPORT_COLORS[s] || colors.steelDark;
}

const RIDE_TYPE_ROUTE_COLORS: Record<string, string> = {
  recovery: "#3a5a3a",
  endurance: colors.cyan,
  tempo: colors.metricTime,
  threshold: colors.metricHr,
  race: "#c060ff",
};

function rideTypeRouteColor(rideType?: string | null): string {
  if (!rideType) return colors.cyan;
  return RIDE_TYPE_ROUTE_COLORS[rideType] || colors.cyan;
}

// ---- Metric cell ----
function MetricCell({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  const color = METRIC_COLORS[label] || colors.cyan;
  const icon = METRIC_ICONS[label];
  return (
    <View style={metricStyles.cell}>
      <View style={metricStyles.labelRow}>
        {icon && (
          <Ionicons
            name={icon}
            size={9}
            color={color}
            style={{ opacity: 0.85 }}
          />
        )}
        <Text style={metricStyles.label}>{label}</Text>
      </View>
      <Text style={metricStyles.value}>
        {value}
        {unit ? <Text style={metricStyles.unit}> {unit}</Text> : null}
      </Text>
      {/* Accent bottom line */}
      <View
        style={[metricStyles.accent, { backgroundColor: color, opacity: 0.4 }]}
      />
    </View>
  );
}

const metricStyles = StyleSheet.create({
  cell: {
    backgroundColor: colors.panel,
    paddingVertical: 8,
    paddingHorizontal: 10,
    position: "relative",
    overflow: "hidden",
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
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
    fontSize: 17,
    color: colors.chalk,
    marginTop: 3,
  },
  unit: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.steelDark,
  },
  accent: {
    position: "absolute",
    bottom: 0,
    left: 0,
    width: "50%",
    height: 1,
    borderTopRightRadius: 1,
  },
});

// ---- Insight callout ----
function InsightCallout({ insight }: { insight: Activity["cadivInsight"] }) {
  if (!insight) return null;
  const t = insight.type;
  const bgColor =
    t === "positive" ? "#071215" : t === "improvement" ? "#120f07" : "#0e0e10";
  const borderColor =
    t === "positive" ? "#0e2a30" : t === "improvement" ? "#2a2215" : "#1e1e22";
  const textColor =
    t === "positive" ? "#8edbe8" : t === "improvement" ? "#d4b878" : "#aaa";
  const accentColor =
    t === "positive"
      ? colors.cyan
      : t === "improvement"
        ? "#e8b84d"
        : colors.steelDark;

  return (
    <View
      style={[
        insightStyles.container,
        { backgroundColor: bgColor, borderTopColor: borderColor },
      ]}
    >
      <Text style={[insightStyles.badge, { color: accentColor }]}>
        CADIV ANALYSIS
      </Text>
      <Text style={[insightStyles.text, { color: textColor }]}>
        {insight.text}
      </Text>
    </View>
  );
}

const insightStyles = StyleSheet.create({
  container: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  badge: {
    fontFamily: fonts.bodyBold,
    fontSize: 9,
    letterSpacing: 1.2,
    marginBottom: 3,
  },
  text: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    lineHeight: 19,
  },
});

// ---- Ride Card ----
function RideCard({
  activity,
  index,
  weather,
}: {
  activity: Activity;
  index: number;
  weather?: RideWeatherReport;
}) {
  const metrics: { label: string; value: string; unit: string }[] = [
    {
      label: "Distance",
      value: fmtDistance(activity.distance),
      unit: fmtDistanceUnit(),
    },
    { label: "Time", value: fmtDuration(activity.movingTime), unit: "" },
    {
      label: "Elevation",
      value: fmtElevation(activity.totalElevationGain),
      unit: fmtElevationUnit(),
    },
  ];
  if (activity.averageWatts) {
    metrics.push({
      label: activity.weightedAverageWatts ? "NP" : "Power",
      value: String(
        activity.weightedAverageWatts || Math.round(activity.averageWatts),
      ),
      unit: "w",
    });
  }
  if (activity.averageHeartrate) {
    metrics.push({
      label: "HR",
      value: String(Math.round(activity.averageHeartrate)),
      unit: "bpm",
    });
  }
  if (activity.averageSpeed) {
    metrics.push({
      label: "Speed",
      value: fmtSpeed(activity.averageSpeed),
      unit: fmtSpeedUnit(),
    });
  }
  if (activity.kilojoules && activity.kilojoules > 0) {
    const cal = Math.round(activity.kilojoules * 1.05); // rough kj → kcal
    metrics.push({
      label: "Energy",
      value: cal.toLocaleString(),
      unit: "kcal",
    });
  }

  const hasMap = !!activity.mapSummaryPolyline && !activity.trainer;

  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: "/activity/[id]",
          params: { id: activity.id },
        } as any)
      }
      style={({ pressed }) => (pressed ? { opacity: 0.85 } : undefined)}
    >
      <Animated.View
        entering={RNFadeIn.delay(Math.min(index * 50, 300))
          .duration(350)
          .easing(Easing.out(Easing.cubic))}
        style={cardStyles.card}
      >
        {/* Route map */}
        {hasMap && (
          <View style={cardStyles.mapContainer}>
            <RouteMap
              polyline={activity.mapSummaryPolyline!}
              width={CARD_MAP_W}
              height={180}
              strokeWidth={2.5}
              strokeColor={rideTypeRouteColor(activity.rideType)}
            />
          </View>
        )}

        {/* Header */}
        <View style={cardStyles.header}>
          <View style={cardStyles.headerLeft}>
            <Text style={cardStyles.name} numberOfLines={1}>
              {activity.name}
            </Text>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                marginTop: 2,
              }}
            >
              <Text style={cardStyles.date}>
                {fmtDate(activity.startDateLocal)}
              </Text>
              {weather?.tempDisplay && (
                <Text style={cardStyles.weatherInline}>
                  {WEATHER_EMOJI[weather.weather?.condition] || "🌤️"}{" "}
                  {weather.tempDisplay.high}°{weather.tempDisplay.unit}
                  {weather.weather?.windSpeedMax > 15
                    ? ` 💨${weather.windDisplay?.speed}`
                    : ""}
                </Text>
              )}
            </View>
          </View>
          <View style={cardStyles.badges}>
            {activity.sources && activity.sources.length > 1 && (
              <View style={cardStyles.sourceBadge}>
                {activity.sources.includes("strava") && (
                  <View
                    style={[
                      cardStyles.sourceDot,
                      { backgroundColor: STRAVA_COLOR },
                    ]}
                  />
                )}
                {activity.sources.includes("whoop") && (
                  <View
                    style={[
                      cardStyles.sourceDot,
                      { backgroundColor: WHOOP_COLOR },
                    ]}
                  />
                )}
              </View>
            )}
            <View
              style={[
                cardStyles.sportBadge,
                { borderColor: sportColor(activity.sportType) + "50" },
              ]}
            >
              <Text
                style={[
                  cardStyles.sportText,
                  { color: sportColor(activity.sportType) },
                ]}
              >
                {SPORT_LABELS[activity.sportType] || activity.sportType}
              </Text>
            </View>
            {(activity.prCount ?? 0) > 0 && (
              <View style={cardStyles.prBadge}>
                <Ionicons name="star" size={9} color={colors.ember} />
                <Text style={cardStyles.prText}>
                  {activity.prCount} PR{(activity.prCount ?? 0) > 1 ? "s" : ""}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Insight callout */}
        <InsightCallout insight={activity.cadivInsight} />

        {/* Metrics grid */}
        <View style={cardStyles.metricsGrid}>
          {metrics.map((m) => (
            <MetricCell
              key={m.label}
              label={m.label}
              value={m.value}
              unit={m.unit}
            />
          ))}
        </View>

        {/* Whoop strain strip */}
        {activity.strain != null && activity.sources?.includes("whoop") && (
          <View style={strainStyles.container}>
            <View style={strainStyles.whoopDot} />
            <Text style={strainStyles.label}>Strain</Text>
            <Text style={strainStyles.value}>{activity.strain.toFixed(1)}</Text>
            {activity.zoneDurations && (
              <View style={strainStyles.zoneBar}>
                {(() => {
                  const zones = activity.zoneDurations!;
                  const total = Object.values(zones).reduce((s, v) => s + v, 0);
                  if (total <= 0) return null;
                  const segments = [
                    { val: zones.zone0 + zones.zone1, color: "#2d4a2d" },
                    { val: zones.zone2, color: "#38a56e" },
                    { val: zones.zone3, color: "#d49040" },
                    { val: zones.zone4, color: "#e05555" },
                    { val: zones.zone5, color: "#a855f7" },
                  ];
                  return segments.map((z, i) => {
                    const pct = (z.val / total) * 100;
                    return pct > 0 ? (
                      <View
                        key={i}
                        style={{
                          width: `${pct}%`,
                          backgroundColor: z.color,
                          height: "100%",
                        }}
                      />
                    ) : null;
                  });
                })()}
              </View>
            )}
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

const cardStyles = StyleSheet.create({
  card: {
    backgroundColor: colors.panel,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: spacing.md,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 12,
  },
  headerLeft: {
    flex: 1,
    marginRight: 10,
  },
  name: {
    fontFamily: fonts.display,
    fontSize: 17,
    color: colors.chalk,
  },
  date: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.steelDark,
  },
  badges: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  sportBadge: {
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: colors.panel3,
  },
  sportText: {
    fontFamily: fonts.bodyBold,
    fontSize: 9,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  weatherInline: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.steel,
  },
  prBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    borderWidth: 1,
    borderColor: "#3a1a0f",
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: "#1a0f09",
  },
  prText: {
    fontFamily: fonts.bodyBold,
    fontSize: 9,
    color: colors.ember,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  mapContainer: {
    backgroundColor: "#0c0c0c",
    borderBottomWidth: 1,
    borderBottomColor: "#1a1a1a",
    alignItems: "center",
    overflow: "hidden",
  },
  sourceBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: "#222",
    borderRadius: radius.sm,
    paddingHorizontal: 5,
    paddingVertical: 3,
    backgroundColor: colors.panel3,
  },
  sourceDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderTopWidth: 1,
    borderTopColor: "#1a1a1a",
  },
});

const strainStyles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "#0d1514",
    borderTopWidth: 1,
    borderTopColor: "#1a2a28",
  },
  whoopDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: WHOOP_COLOR,
  },
  label: {
    fontFamily: fonts.bodyBold,
    fontSize: 9,
    color: WHOOP_COLOR,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  value: {
    fontFamily: fonts.display,
    fontSize: 13,
    color: colors.chalk,
  },
  zoneBar: {
    flex: 1,
    flexDirection: "row",
    height: 5,
    borderRadius: 2,
    overflow: "hidden",
    marginLeft: 4,
  },
});

// ---- Main screen ----
export default function DashScreen() {
  const { user } = useAuth();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [weatherMap, setWeatherMap] = useState<
    Record<string, RideWeatherReport>
  >({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const fetchFeed = useCallback(async () => {
    try {
      const raw = await apiFetch<any>("/api/activities/feed?limit=20");
      const mapped: Activity[] = (raw.activities ?? []).map((a: any) => ({
        ...a,
        startDateLocal: a.startDateLocal ?? a.startDate,
        totalElevationGain: a.elevationGain ?? a.totalElevationGain ?? 0,
        distance: a.distance ?? 0,
        movingTime: a.movingTime ?? 0,
      }));
      setActivities(mapped);
      const data = { activities: mapped };
      // Batch-fetch weather for all activities
      const ids = data.activities.map((a) => a.id);
      if (ids.length > 0) {
        apiPost<{ weather: Record<string, RideWeatherReport> }>(
          "/api/weather/batch",
          { activityIds: ids },
        )
          .then((r) => {
            if (r?.weather) setWeatherMap(r.weather);
          })
          .catch(() => {});
      }
    } catch (err) {
      console.error("Failed to fetch feed:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const data = await apiFetch<{
        notifications: AppNotification[];
        unreadCount: number;
      }>("/api/notifications?limit=5");
      setNotifications(data.notifications.filter((n) => !n.read));
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    fetchFeed();
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 30_000);
    return () => clearInterval(timer);
  }, [fetchFeed, fetchNotifications]);

  function onRefresh() {
    setRefreshing(true);
    fetchFeed();
    fetchNotifications();
  }

  async function dismissNotification(id: string) {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    try {
      await apiPost(`/api/notifications/${id}/dismiss`);
    } catch {
      // silent
    }
  }

  const displayName = user
    ? user.firstName || user.username || "Rider"
    : "Rider";

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.header}>
          <Text style={styles.greeting}>Hey, {displayName}</Text>
          <Text style={styles.subtitle}>Loading your rides...</Text>
        </View>
        <View style={{ paddingHorizontal: spacing.lg }}>
          <ShimmerList count={4} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <FlatList
        data={activities}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <RideCard
            activity={item}
            index={index}
            weather={weatherMap[item.id]}
          />
        )}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.headerRow}>
              <View>
                <Text style={styles.greeting}>Hey, {displayName}</Text>
                <Text style={styles.subtitle}>
                  {activities.length} recent ride
                  {activities.length !== 1 ? "s" : ""}
                </Text>
              </View>
            </View>

            {/* Notification banners */}
            {notifications.map((n) => (
              <Pressable
                key={n.id}
                onPress={() => dismissNotification(n.id)}
                style={notifStyles.banner}
              >
                <View
                  style={[
                    notifStyles.dot,
                    {
                      backgroundColor:
                        n.meta?.provider === "strava"
                          ? STRAVA_COLOR
                          : n.meta?.provider === "whoop"
                            ? WHOOP_COLOR
                            : colors.ember,
                    },
                  ]}
                />
                <View style={notifStyles.content}>
                  <Text style={notifStyles.title}>{n.title}</Text>
                  <Text style={notifStyles.body} numberOfLines={1}>
                    {n.body}
                  </Text>
                </View>
                <Ionicons name="close" size={14} color={colors.steelDark} />
              </Pressable>
            ))}
          </View>
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.ember}
            progressBackgroundColor={colors.bg0}
          />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name="bicycle-outline"
                size={28}
                color={colors.steelDark}
              />
            </View>
            <Text style={styles.emptyText}>No rides yet</Text>
            <Text style={styles.emptySubtext}>
              Import your Strava data to see your feed
            </Text>
          </View>
        }
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg0,
  },
  header: {
    paddingBottom: spacing.md,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  greeting: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.chalk,
    letterSpacing: 0.3,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.steelDark,
    marginTop: 2,
    letterSpacing: 0.3,
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  empty: {
    alignItems: "center",
    paddingTop: 80,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.lg,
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
    marginTop: 4,
  },
});

const notifStyles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: spacing.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  content: {
    flex: 1,
  },
  title: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.chalk,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.steelDark,
    marginTop: 1,
  },
});
