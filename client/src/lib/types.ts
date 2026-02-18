export interface Activity {
  id: string;
  sources?: ("strava" | "whoop")[];
  name: string;
  sportType: string;
  distance: number;
  movingTime: number;
  totalElevationGain: number;
  averageWatts?: number;
  weightedAverageWatts?: number;
  averageHeartrate?: number;
  averageSpeed?: number;
  averageCadence?: number;
  kilojoules?: number;
  maxWatts?: number;
  maxHeartrate?: number;
  prCount: number;
  startDateLocal: string;
  mapSummaryPolyline?: string;
  trainer: boolean;
  cadivInsight?: { text: string; type: "positive" | "neutral" | "improvement" };
  rideType?: string | null;
  // Whoop data (present on merged or whoop-only entries)
  strain?: number | null;
  scoreState?: string | null;
  whoopHeartrate?: number | null;
  whoopMaxHeartrate?: number | null;
  whoopKilojoules?: number | null;
  whoopDistance?: number | null;
  whoopElevation?: number | null;
  zoneDurations?: {
    zone0: number;
    zone1: number;
    zone2: number;
    zone3: number;
    zone4: number;
    zone5: number;
  } | null;
}

export interface FeedResponse {
  activities: Activity[];
  pagination: { page: number; totalPages: number; total: number };
}

export interface StatsResponse {
  thisWeek: StatPeriod;
  allTime: StatPeriod & { longestRide?: number; bestPower?: number };
  weeklyTrend: { weekStart: string; distance: number }[];
}

export interface StatPeriod {
  rides: number;
  distance: number;
  time: number;
  elevation: number;
  avgPower?: number;
  avgHr?: number;
  energy: number;
}

export interface InsightsResponse {
  totalRides: number;
  fitnessScore: number;
  fatigueScore: number;
  formScore: number;
  estimatedFtp: number | null;
  consistencyScore: number;
  recoveryStatus: string;
  fitnessTrend: string;
  zoneDistribution: {
    recovery: number;
    endurance: number;
    tempo: number;
    threshold: number;
    vo2max: number;
    totalClassified: number;
  } | null;
  recommendations: Recommendation[];
  insights: Insight[];
  avgRideDurationMin: number;
  bestRecentPower: number | null;
  longestRecentRideMiles: number;
  avgHrEfficiency: number | null;
  weeklyLoadRampPct: number | null;
}

export interface Recommendation {
  type: "ride" | "rest" | "focus" | "warning";
  title: string;
  body: string;
}

export interface Insight {
  title: string;
  body: string;
  priority: "high" | "medium" | "low";
  category: string;
  metric?: string;
}

// ═══════════════════════════════════════════════════════════════
// WEATHER
// ═══════════════════════════════════════════════════════════════

export interface WeatherCondition {
  label: string;
  icon: string;
  severity: "clear" | "mild" | "moderate" | "severe";
}

export interface DayWeather {
  date: string;
  tempHigh: number;
  tempLow: number;
  tempMean: number;
  apparentHigh: number;
  apparentLow: number;
  weatherCode: number;
  condition: WeatherCondition;
  precipSum: number;
  precipProb: number;
  windSpeedMax: number;
  windGustMax: number;
  windDirection: number;
  humidity: number;
  uvIndexMax: number;
  sunrise: string | null;
  sunset: string | null;
  isForecast: boolean;
}

export interface RideWeatherReport {
  weather: DayWeather;
  tempDisplay: { high: string; low: string; unit: string };
  windDisplay: { speed: string; gust: string; unit: string; direction: string };
  summary: string;
}

export interface RideAdvice {
  date: string;
  dayLabel: string;
  score: number;
  verdict: "send_it" | "decent" | "iffy" | "nope";
  message: string;
}

export interface ForecastReport {
  days: DayWeather[];
  rideAdvice: RideAdvice[];
}

// ═══════════════════════════════════════════════════════════════
// NOTIFICATIONS
// ═══════════════════════════════════════════════════════════════

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  meta: { provider?: string; count?: number; activityNames?: string[] } | null;
  read: boolean;
  dismissed: boolean;
  createdAt: string;
}

export interface NotificationsResponse {
  notifications: AppNotification[];
  unreadCount: number;
}
