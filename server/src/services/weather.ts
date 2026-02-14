import { prisma } from "../lib/db.js";

// ═══════════════════════════════════════════════════════════════
// WMO WEATHER CODE MAPPING
// ═══════════════════════════════════════════════════════════════

interface WeatherCondition {
  label: string;
  icon: string; // emoji-style identifier for the client
  severity: "clear" | "mild" | "moderate" | "severe";
}

const WMO_CODES: Record<number, WeatherCondition> = {
  0: { label: "Clear sky", icon: "clear", severity: "clear" },
  1: { label: "Mainly clear", icon: "clear", severity: "clear" },
  2: { label: "Partly cloudy", icon: "partly_cloudy", severity: "clear" },
  3: { label: "Overcast", icon: "overcast", severity: "mild" },
  45: { label: "Fog", icon: "fog", severity: "moderate" },
  48: { label: "Depositing rime fog", icon: "fog", severity: "moderate" },
  51: { label: "Light drizzle", icon: "drizzle", severity: "mild" },
  53: { label: "Moderate drizzle", icon: "drizzle", severity: "moderate" },
  55: { label: "Dense drizzle", icon: "drizzle", severity: "moderate" },
  56: { label: "Freezing drizzle", icon: "freezing", severity: "severe" },
  57: { label: "Heavy freezing drizzle", icon: "freezing", severity: "severe" },
  61: { label: "Slight rain", icon: "rain", severity: "mild" },
  63: { label: "Moderate rain", icon: "rain", severity: "moderate" },
  65: { label: "Heavy rain", icon: "heavy_rain", severity: "severe" },
  66: { label: "Freezing rain", icon: "freezing", severity: "severe" },
  67: { label: "Heavy freezing rain", icon: "freezing", severity: "severe" },
  71: { label: "Slight snow", icon: "snow", severity: "moderate" },
  73: { label: "Moderate snow", icon: "snow", severity: "severe" },
  75: { label: "Heavy snow", icon: "snow", severity: "severe" },
  77: { label: "Snow grains", icon: "snow", severity: "moderate" },
  80: { label: "Slight rain showers", icon: "rain", severity: "mild" },
  81: { label: "Moderate rain showers", icon: "rain", severity: "moderate" },
  82: { label: "Violent rain showers", icon: "heavy_rain", severity: "severe" },
  85: { label: "Slight snow showers", icon: "snow", severity: "moderate" },
  86: { label: "Heavy snow showers", icon: "snow", severity: "severe" },
  95: { label: "Thunderstorm", icon: "thunderstorm", severity: "severe" },
  96: {
    label: "Thunderstorm with hail",
    icon: "thunderstorm",
    severity: "severe",
  },
  99: {
    label: "Thunderstorm with heavy hail",
    icon: "thunderstorm",
    severity: "severe",
  },
};

export function decodeWeatherCode(code: number): WeatherCondition {
  return (
    WMO_CODES[code] || { label: "Unknown", icon: "unknown", severity: "mild" }
  );
}

// ═══════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════

export interface DayWeather {
  date: string; // YYYY-MM-DD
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

export interface ForecastReport {
  days: DayWeather[];
  rideAdvice: RideAdvice[];
}

export interface RideAdvice {
  date: string;
  dayLabel: string;
  score: number; // 0-100: how good for riding
  verdict: "send_it" | "decent" | "iffy" | "nope";
  message: string;
}

// ═══════════════════════════════════════════════════════════════
// CACHE HELPERS
// ═══════════════════════════════════════════════════════════════

function roundCoord(n: number): number {
  return Math.round(n * 100) / 100;
}

function dateToYmd(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function ymdToDate(s: string): Date {
  const d = new Date(s + "T00:00:00Z");
  return d;
}

async function getCached(
  lat: number,
  lng: number,
  date: string,
): Promise<DayWeather | null> {
  const row = await prisma.weatherCache.findUnique({
    where: {
      lat_lng_date: {
        lat: roundCoord(lat),
        lng: roundCoord(lng),
        date: ymdToDate(date),
      },
    },
  });
  if (!row) return null;

  // Don't use cached forecast data that's older than 3 hours
  if (row.isForecast) {
    const ageMs = Date.now() - row.updatedAt.getTime();
    if (ageMs > 3 * 60 * 60 * 1000) return null;
  }

  return {
    date,
    tempHigh: row.tempHigh,
    tempLow: row.tempLow,
    tempMean: row.tempMean,
    apparentHigh: row.apparentHigh,
    apparentLow: row.apparentLow,
    weatherCode: row.weatherCode,
    condition: decodeWeatherCode(row.weatherCode),
    precipSum: row.precipSum,
    precipProb: row.precipProb,
    windSpeedMax: row.windSpeedMax,
    windGustMax: row.windGustMax,
    windDirection: row.windDirection,
    humidity: row.humidity,
    uvIndexMax: row.uvIndexMax,
    sunrise: row.sunrise,
    sunset: row.sunset,
    isForecast: row.isForecast,
  };
}

async function cacheWeather(
  lat: number,
  lng: number,
  day: DayWeather,
): Promise<void> {
  const rLat = roundCoord(lat);
  const rLng = roundCoord(lng);
  await prisma.weatherCache.upsert({
    where: {
      lat_lng_date: { lat: rLat, lng: rLng, date: ymdToDate(day.date) },
    },
    update: {
      tempHigh: day.tempHigh,
      tempLow: day.tempLow,
      tempMean: day.tempMean,
      apparentHigh: day.apparentHigh,
      apparentLow: day.apparentLow,
      weatherCode: day.weatherCode,
      precipSum: day.precipSum,
      precipProb: day.precipProb,
      windSpeedMax: day.windSpeedMax,
      windGustMax: day.windGustMax,
      windDirection: day.windDirection,
      humidity: day.humidity,
      uvIndexMax: day.uvIndexMax,
      sunrise: day.sunrise,
      sunset: day.sunset,
      isForecast: day.isForecast,
    },
    create: {
      lat: rLat,
      lng: rLng,
      date: ymdToDate(day.date),
      tempHigh: day.tempHigh,
      tempLow: day.tempLow,
      tempMean: day.tempMean,
      apparentHigh: day.apparentHigh,
      apparentLow: day.apparentLow,
      weatherCode: day.weatherCode,
      precipSum: day.precipSum,
      precipProb: day.precipProb,
      windSpeedMax: day.windSpeedMax,
      windGustMax: day.windGustMax,
      windDirection: day.windDirection,
      humidity: day.humidity,
      uvIndexMax: day.uvIndexMax,
      sunrise: day.sunrise,
      sunset: day.sunset,
      isForecast: day.isForecast,
    },
  });
}

// ═══════════════════════════════════════════════════════════════
// OPEN-METEO FETCH HELPERS
// ═══════════════════════════════════════════════════════════════

const DAILY_PARAMS = [
  "temperature_2m_max",
  "temperature_2m_min",
  "temperature_2m_mean",
  "apparent_temperature_max",
  "apparent_temperature_min",
  "weather_code",
  "precipitation_sum",
  "precipitation_probability_max",
  "wind_speed_10m_max",
  "wind_gusts_10m_max",
  "wind_direction_10m_dominant",
  "relative_humidity_2m_mean",
  "uv_index_max",
  "sunrise",
  "sunset",
].join(",");

function parseOpenMeteoDays(json: any, isForecast: boolean): DayWeather[] {
  const d = json.daily;
  if (!d || !d.time) return [];
  const days: DayWeather[] = [];
  for (let i = 0; i < d.time.length; i++) {
    const code = (d.weather_code ?? d.weathercode)?.[i] ?? 0;
    days.push({
      date: d.time[i],
      tempHigh: d.temperature_2m_max?.[i] ?? 0,
      tempLow: d.temperature_2m_min?.[i] ?? 0,
      tempMean: d.temperature_2m_mean?.[i] ?? 0,
      apparentHigh: d.apparent_temperature_max?.[i] ?? 0,
      apparentLow: d.apparent_temperature_min?.[i] ?? 0,
      weatherCode: code,
      condition: decodeWeatherCode(code),
      precipSum: d.precipitation_sum?.[i] ?? 0,
      precipProb: d.precipitation_probability_max?.[i] ?? 0,
      windSpeedMax: (d.wind_speed_10m_max ?? d.windspeed_10m_max)?.[i] ?? 0,
      windGustMax: (d.wind_gusts_10m_max ?? d.windgusts_10m_max)?.[i] ?? 0,
      windDirection:
        (d.wind_direction_10m_dominant ?? d.winddirection_10m_dominant)?.[i] ??
        0,
      humidity: d.relative_humidity_2m_mean?.[i] ?? 0,
      uvIndexMax: d.uv_index_max?.[i] ?? 0,
      sunrise: d.sunrise?.[i]?.slice(11, 16) ?? null,
      sunset: d.sunset?.[i]?.slice(11, 16) ?? null,
      isForecast,
    });
  }
  return days;
}

async function fetchHistorical(
  lat: number,
  lng: number,
  startDate: string,
  endDate: string,
): Promise<DayWeather[]> {
  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lng}&start_date=${startDate}&end_date=${endDate}&daily=${DAILY_PARAMS}&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const json = await res.json();
  return parseOpenMeteoDays(json, false);
}

async function fetchForecast(
  lat: number,
  lng: number,
  days: number = 7,
): Promise<DayWeather[]> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&daily=${DAILY_PARAMS}&timezone=auto&forecast_days=${days}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const json = await res.json();
  return parseOpenMeteoDays(json, true);
}

// ═══════════════════════════════════════════════════════════════
// PUBLIC API
// ═══════════════════════════════════════════════════════════════

/**
 * Get weather for a specific activity date + location.
 * Uses cache, falls back to Open-Meteo historical API.
 */
export async function getActivityWeather(
  lat: number,
  lng: number,
  dateStr: string,
): Promise<RideWeatherReport | null> {
  if (!lat || !lng) return null;

  // Check cache first
  let day = await getCached(lat, lng, dateStr);
  if (!day) {
    // Determine if this date is in the past or future
    const now = new Date();
    const target = new Date(dateStr + "T12:00:00Z");
    const diffDays = Math.round(
      (target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
    );

    if (diffDays > 7) {
      // Too far in the future for forecast
      return null;
    }

    let fetched: DayWeather[];
    if (diffDays >= -1) {
      // Recent or future — use forecast API
      fetched = await fetchForecast(lat, lng, 7);
    } else {
      // Historical — use archive API
      fetched = await fetchHistorical(lat, lng, dateStr, dateStr);
    }

    // Cache all fetched days
    for (const d of fetched) {
      await cacheWeather(lat, lng, d);
    }

    day = fetched.find((d) => d.date === dateStr) ?? null;
  }

  if (!day) return null;

  return formatRideWeather(day);
}

/**
 * Get 7-day forecast for a location.
 * Includes ride-ability scoring and advice messages.
 */
export async function getForecastReport(
  lat: number,
  lng: number,
): Promise<ForecastReport | null> {
  if (!lat || !lng) return null;

  const today = dateToYmd(new Date());

  // Check if we have recent cache for today
  const cached = await getCached(lat, lng, today);
  let days: DayWeather[];

  if (cached) {
    // Fetch all 7 days from cache
    const allCached: DayWeather[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const c = await getCached(lat, lng, dateToYmd(d));
      if (c) allCached.push(c);
    }
    if (allCached.length >= 7) {
      days = allCached;
    } else {
      days = await fetchForecast(lat, lng, 7);
      for (const d of days) await cacheWeather(lat, lng, d);
    }
  } else {
    days = await fetchForecast(lat, lng, 7);
    for (const d of days) await cacheWeather(lat, lng, d);
  }

  if (days.length === 0) return null;

  const rideAdvice = days.map((d) => scoreRideDay(d));

  return { days, rideAdvice };
}

/**
 * Geocode a zip/postal code to lat/lng using Open-Meteo geocoding API.
 */
export async function geocodeZip(
  zip: string,
): Promise<{ lat: number; lng: number } | null> {
  if (!zip || zip.trim().length < 3) return null;
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(zip.trim())}&count=1&language=en&format=json`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    if (data.results && data.results.length > 0) {
      return { lat: data.results[0].latitude, lng: data.results[0].longitude };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Get location for a user: zip code first, then most recent activity GPS.
 * Falls back to null if neither is available.
 */
export async function getUserLocation(
  userId: string,
): Promise<{ lat: number; lng: number } | null> {
  // Check for zip code in user preferences first
  const prefs = await prisma.userPreferences.findUnique({
    where: { userId },
    select: { zipCode: true },
  });
  if (prefs?.zipCode) {
    const loc = await geocodeZip(prefs.zipCode);
    if (loc) return loc;
  }

  // Fall back to most recent activity GPS
  const recent = await prisma.stravaActivity.findFirst({
    where: {
      userId,
      NOT: { startLatlng: { isEmpty: true } },
    },
    orderBy: { startDate: "desc" },
    select: { startLatlng: true },
  });
  if (!recent || recent.startLatlng.length < 2) return null;
  return { lat: recent.startLatlng[0], lng: recent.startLatlng[1] };
}

/**
 * Bulk-fetch weather for multiple activities at once (for feed cards).
 * Returns a map of activityId -> DayWeather.
 */
export async function getWeatherForActivities(
  activities: {
    id: string;
    startLatlng: number[];
    startDateLocal: Date;
  }[],
): Promise<Record<string, DayWeather>> {
  const result: Record<string, DayWeather> = {};
  const toFetch: {
    id: string;
    lat: number;
    lng: number;
    date: string;
  }[] = [];

  // Check cache first for each activity
  for (const a of activities) {
    if (!a.startLatlng || a.startLatlng.length < 2) continue;
    const lat = a.startLatlng[0];
    const lng = a.startLatlng[1];
    const date = dateToYmd(a.startDateLocal);
    const cached = await getCached(lat, lng, date);
    if (cached) {
      result[a.id] = cached;
    } else {
      toFetch.push({ id: a.id, lat, lng, date });
    }
  }

  // Batch-fetch missing weather data (group by unique lat/lng/date combos)
  const seen = new Set<string>();
  for (const item of toFetch) {
    const key = `${roundCoord(item.lat)}_${roundCoord(item.lng)}_${item.date}`;
    if (seen.has(key)) continue;
    seen.add(key);

    try {
      const days = await fetchHistorical(
        item.lat,
        item.lng,
        item.date,
        item.date,
      );
      for (const d of days) {
        await cacheWeather(item.lat, item.lng, d);
      }
      // Assign to all activities with this location/date
      for (const t of toFetch) {
        if (
          roundCoord(t.lat) === roundCoord(item.lat) &&
          roundCoord(t.lng) === roundCoord(item.lng) &&
          t.date === item.date
        ) {
          const match = days.find((d) => d.date === t.date);
          if (match) result[t.id] = match;
        }
      }
    } catch {
      // Silently skip failed fetches
    }
  }

  return result;
}

// ═══════════════════════════════════════════════════════════════
// FORMATTING + SCORING
// ═══════════════════════════════════════════════════════════════

function windDirectionLabel(deg: number): string {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const idx = Math.round(deg / 45) % 8;
  return dirs[idx];
}

function celsiusToFahrenheit(c: number): number {
  return Math.round(c * 1.8 + 32);
}

function kmhToMph(kmh: number): number {
  return Math.round(kmh * 0.621371);
}

function formatRideWeather(day: DayWeather): RideWeatherReport {
  const tHighF = celsiusToFahrenheit(day.tempHigh);
  const tLowF = celsiusToFahrenheit(day.tempLow);
  const windMph = kmhToMph(day.windSpeedMax);
  const gustMph = kmhToMph(day.windGustMax);

  // Build a human-readable summary
  const parts: string[] = [];
  parts.push(day.condition.label);
  parts.push(`${tHighF}°/${tLowF}°F`);
  if (day.windSpeedMax > 20)
    parts.push(`Wind ${windMph} mph gusting ${gustMph}`);
  if (day.precipSum > 0) parts.push(`${day.precipSum.toFixed(1)}mm precip`);

  return {
    weather: day,
    tempDisplay: {
      high: String(tHighF),
      low: String(tLowF),
      unit: "°F",
    },
    windDisplay: {
      speed: String(windMph),
      gust: String(gustMph),
      unit: "mph",
      direction: windDirectionLabel(day.windDirection),
    },
    summary: parts.join(" · "),
  };
}

/**
 * Score a day for ride-ability (0-100) and return advice.
 */
function scoreRideDay(day: DayWeather): RideAdvice {
  let score = 100;

  // Temperature penalty (ideal: 55-80°F / 13-27°C)
  const tempMeanF = celsiusToFahrenheit(day.tempMean);
  if (tempMeanF < 32) score -= 40;
  else if (tempMeanF < 45) score -= 25;
  else if (tempMeanF < 55) score -= 10;
  else if (tempMeanF > 100) score -= 35;
  else if (tempMeanF > 90) score -= 20;
  else if (tempMeanF > 80) score -= 5;

  // Precipitation penalty
  if (day.precipProb > 80) score -= 30;
  else if (day.precipProb > 60) score -= 20;
  else if (day.precipProb > 40) score -= 10;
  if (day.precipSum > 10) score -= 15;
  else if (day.precipSum > 5) score -= 8;

  // Wind penalty (cycling is very wind-sensitive)
  const windMph = kmhToMph(day.windSpeedMax);
  if (windMph > 30) score -= 30;
  else if (windMph > 20) score -= 15;
  else if (windMph > 15) score -= 5;

  // Weather code severity
  const sev = day.condition.severity;
  if (sev === "severe") score -= 25;
  else if (sev === "moderate") score -= 10;

  // Humidity penalty
  if (day.humidity > 90) score -= 10;
  else if (day.humidity > 80) score -= 5;

  // UV bonus for clear days
  if (day.uvIndexMax > 3 && day.uvIndexMax < 8 && sev === "clear") score += 5;

  score = Math.max(0, Math.min(100, score));

  const date = day.date;
  const dayDate = new Date(date + "T12:00:00Z");
  const dayLabel = dayDate.toLocaleDateString("en-US", { weekday: "short" });

  let verdict: RideAdvice["verdict"];
  let message: string;

  if (score >= 80) {
    verdict = "send_it";
    message = pickMessage(SEND_IT_MSGS, day);
  } else if (score >= 60) {
    verdict = "decent";
    message = pickMessage(DECENT_MSGS, day);
  } else if (score >= 35) {
    verdict = "iffy";
    message = pickMessage(IFFY_MSGS, day);
  } else {
    verdict = "nope";
    message = pickMessage(NOPE_MSGS, day);
  }

  return { date, dayLabel, score, verdict, message };
}

function pickMessage(
  pool: ((d: DayWeather) => string)[],
  day: DayWeather,
): string {
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx](day);
}

// ═══════════════════════════════════════════════════════════════
// RIDE-OR-NOT MESSAGE BANKS
// ═══════════════════════════════════════════════════════════════

const tF = (c: number) => celsiusToFahrenheit(c);
const wM = (k: number) => kmhToMph(k);

const SEND_IT_MSGS: ((d: DayWeather) => string)[] = [
  (d) =>
    `${tF(d.tempHigh)}°F and ${d.condition.label.toLowerCase()}. Get out there, no excuses.`,
  (d) =>
    `Perfect riding weather. ${tF(d.tempHigh)}°F, low wind. Kit up and send it.`,
  (d) =>
    `${d.condition.label} skies, ${tF(d.tempHigh)}°F. This is what we train for. Go ride.`,
  (d) =>
    `If you don't ride today at ${tF(d.tempHigh)}°F with these conditions, when will you?`,
  (d) =>
    `Chef's kiss weather. ${tF(d.tempHigh)}°F, ${d.humidity}% humidity. Absolutely send it.`,
  (d) =>
    `Weather gods are smiling. ${d.condition.label.toLowerCase()}, ${tF(d.tempHigh)}°F. No trainer today.`,
  (d) =>
    `Prime conditions. ${tF(d.tempHigh)}°F and barely any wind. Get those miles in.`,
  (d) =>
    `${tF(d.tempHigh)}°F, ${d.condition.label.toLowerCase()}. Your bike is lonely. Go fix that.`,
];

const DECENT_MSGS: ((d: DayWeather) => string)[] = [
  (d) =>
    `${tF(d.tempHigh)}°F with some ${d.condition.label.toLowerCase()}. Rideable, just layer smart.`,
  (d) =>
    `Not perfect but not bad. ${tF(d.tempHigh)}°F, ${wM(d.windSpeedMax)} mph wind. Go for it.`,
  (d) =>
    `Decent riding window. ${d.condition.label}, ${tF(d.tempHigh)}°F. Maybe a shorter route.`,
  (d) =>
    `${d.precipProb}% rain chance, ${tF(d.tempHigh)}°F. Roll the dice or hit the trainer.`,
  (d) =>
    `Manageable conditions. ${tF(d.tempHigh)}°F, wind from the ${windDirectionLabel(d.windDirection)}. Plan your route accordingly.`,
  (d) =>
    `Not Instagram-perfect weather but real cyclists ride in this. ${tF(d.tempHigh)}°F, go get some.`,
];

const IFFY_MSGS: ((d: DayWeather) => string)[] = [
  (d) =>
    `${tF(d.tempHigh)}°F and ${d.condition.label.toLowerCase()}. Trainer day unless you're feeling spicy.`,
  (d) =>
    `${d.precipProb}% rain, ${wM(d.windSpeedMax)} mph gusts. Honestly, the trainer is calling.`,
  (d) =>
    `${d.condition.label} at ${tF(d.tempHigh)}°F. Could go either way. Check the radar first.`,
  (d) =>
    `Sketchy vibes. ${tF(d.tempHigh)}°F, ${d.condition.label.toLowerCase()}. Indoor workout might be the move.`,
  (d) =>
    `It's giving "rest day" energy. ${tF(d.tempHigh)}°F, ${d.precipProb}% precipitation chance.`,
  (d) =>
    `Wind at ${wM(d.windSpeedMax)} mph and ${d.condition.label.toLowerCase()}. Your call, but the couch looks nice.`,
];

const NOPE_MSGS: ((d: DayWeather) => string)[] = [
  (d) =>
    `${tF(d.tempHigh)}°F with ${d.condition.label.toLowerCase()}. Nah. Stay home and drink strawberry milk.`,
  (d) =>
    `Hard no. ${d.condition.label}, ${wM(d.windSpeedMax)} mph wind at ${tF(d.tempHigh)}°F. Trainer or rest.`,
  (d) =>
    `${d.condition.label} and ${tF(d.tempHigh)}°F. Your bike doesn't want to go out in that either.`,
  (d) =>
    `Absolutely not. ${d.precipProb}% precip, ${wM(d.windSpeedMax)} mph gusts. Netflix and recovery day.`,
  (d) =>
    `Weather says no. ${d.condition.label.toLowerCase()} at ${tF(d.tempHigh)}°F. Hit the rollers or take a rest day.`,
  (d) =>
    `${tF(d.tempHigh)}°F, ${d.condition.label.toLowerCase()}, ${wM(d.windSpeedMax)} mph wind. That's a whole lot of nope. Couch wins.`,
  (d) =>
    `Not even the pros would ride in this. ${d.condition.label}, ${tF(d.tempHigh)}°F. Strawberry milk time.`,
  (d) =>
    `Mother nature chose violence today. ${d.condition.label.toLowerCase()}, ${tF(d.tempHigh)}°F. Rest up.`,
];
