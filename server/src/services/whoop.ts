import { prisma } from "../lib/db.js";

const WHOOP_API_BASE = "https://api.prod.whoop.com/developer/v2";

// Whoop sport_name values that map to cycling activities
const CYCLING_SPORT_NAMES = new Set([
  "cycling",
  "spinning",
  "mountain biking",
  "gravel cycling",
  "bike",
  "indoor cycling",
  "outdoor cycling",
  "stationary cycling",
  "track cycling",
  "bmx",
  "cyclocross",
  "e-biking",
]);
const WHOOP_TOKEN_URL = "https://api.prod.whoop.com/oauth/oauth2/token";

interface WhoopTokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token: string;
  scope: string;
  token_type: string;
}

export interface WhoopWorkout {
  id: string;
  user_id: number;
  created_at: string;
  updated_at: string;
  start: string;
  end: string;
  timezone_offset: string | null;
  sport_name: string;
  sport_id: number;
  score_state: string; // "SCORED" | "PENDING_SCORE" | "UNSCORABLE"
  score: {
    strain: number;
    average_heart_rate: number;
    max_heart_rate: number;
    kilojoule: number;
    percent_recorded: number;
    distance_meter: number | null;
    altitude_gain_meter: number | null;
    altitude_change_meter: number | null;
    zone_durations: {
      zone_zero_milli: number;
      zone_one_milli: number;
      zone_two_milli: number;
      zone_three_milli: number;
      zone_four_milli: number;
      zone_five_milli: number;
    } | null;
  } | null;
}

interface WhoopPaginatedResponse<T> {
  records: T[];
  next_token: string | null;
}

/**
 * Get a valid access token for a user's Whoop auth.
 * Refreshes automatically if expired.
 */
export async function getWhoopAccessToken(userId: string): Promise<string> {
  const auth = await prisma.auth.findFirst({
    where: { userId, provider: "whoop" },
  });

  if (!auth || !auth.accessToken || !auth.refreshToken) {
    throw new Error("No Whoop auth found for user");
  }

  const now = Math.floor(Date.now() / 1000);
  if (auth.expiresAt && auth.expiresAt > now + 60) {
    return auth.accessToken;
  }

  // Token expired or about to expire — refresh
  const clientId = process.env.WHOOP_CLIENT_ID;
  const clientSecret = process.env.WHOOP_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error("Whoop client credentials not configured");
  }

  const response = await fetch(WHOOP_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: auth.refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      scope: "offline",
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Whoop token refresh failed: ${response.status} ${body}`);
  }

  const data = (await response.json()) as WhoopTokenResponse;

  // Whoop returns expires_in in seconds; store as epoch
  const expiresAt = Math.floor(Date.now() / 1000) + data.expires_in;

  await prisma.auth.update({
    where: { id: auth.id },
    data: {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt,
      tokenType: data.token_type,
      scope: data.scope,
    },
  });

  return data.access_token;
}

/**
 * Fetch a single page of workouts from Whoop.
 */
async function fetchWorkoutsPage(
  accessToken: string,
  nextToken?: string | null,
  limit: number = 25,
  startDate?: string,
): Promise<WhoopPaginatedResponse<WhoopWorkout>> {
  const url = new URL(`${WHOOP_API_BASE}/activity/workout`);
  url.searchParams.set("limit", String(limit));
  if (nextToken) {
    url.searchParams.set("nextToken", nextToken);
  }
  if (startDate) {
    url.searchParams.set("start", startDate);
  }

  const response = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (response.status === 429) {
    const retryAfter = Number(response.headers.get("retry-after") || 60);
    console.log(`Whoop rate limited, waiting ${retryAfter}s...`);
    await new Promise((resolve) => setTimeout(resolve, retryAfter * 1000));
    return fetchWorkoutsPage(accessToken, nextToken, limit, startDate);
  }

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Whoop workouts fetch failed: ${response.status} ${body}`);
  }

  return (await response.json()) as WhoopPaginatedResponse<WhoopWorkout>;
}

/**
 * Fetch ALL workouts from Whoop for a user, paginating through all pages.
 */
export async function fetchAllWhoopWorkouts(
  accessToken: string,
): Promise<WhoopWorkout[]> {
  const allWorkouts: WhoopWorkout[] = [];
  let nextToken: string | null = null;
  let totalFetched = 0;

  while (true) {
    console.log(
      `Fetching Whoop workouts page${nextToken ? ` (token: ${nextToken.slice(0, 10)}...)` : ""}...`,
    );
    const page = await fetchWorkoutsPage(accessToken, nextToken);
    totalFetched += page.records.length;

    // Filter to cycling-related workouts only
    const cycling = page.records.filter((w) =>
      CYCLING_SPORT_NAMES.has(w.sport_name.toLowerCase()),
    );
    allWorkouts.push(...cycling);

    if (!page.next_token || page.records.length === 0) break;
    nextToken = page.next_token;
  }

  console.log(
    `Whoop: ${totalFetched} total workouts fetched, ${allWorkouts.length} cycling workouts kept`,
  );
  return allWorkouts;
}

/**
 * Fetch workouts created after a given ISO date string (for incremental sync).
 * Returns only cycling-related workouts.
 */
export async function fetchWhoopWorkoutsAfter(
  accessToken: string,
  afterIso: string,
): Promise<WhoopWorkout[]> {
  const allWorkouts: WhoopWorkout[] = [];
  let nextToken: string | null = null;

  while (true) {
    const page = await fetchWorkoutsPage(accessToken, nextToken, 25, afterIso);

    const cycling = page.records.filter((w) =>
      CYCLING_SPORT_NAMES.has(w.sport_name.toLowerCase()),
    );
    allWorkouts.push(...cycling);

    if (!page.next_token || page.records.length === 0) break;
    nextToken = page.next_token;
  }

  return allWorkouts;
}

/**
 * Map a Whoop workout to our DB shape.
 */
export function mapWhoopWorkoutToDbRow(userId: string, workout: WhoopWorkout) {
  const score = workout.score;
  const zones = score?.zone_durations;

  return {
    userId,
    whoopId: workout.id,
    whoopUserId: workout.user_id,
    scoreState: workout.score_state,
    sportId: workout.sport_id,
    sportName: workout.sport_name,
    startTime: new Date(workout.start),
    endTime: new Date(workout.end),
    timezoneOffset: workout.timezone_offset,
    strain: score?.strain ?? null,
    averageHeartRate: score?.average_heart_rate ?? null,
    maxHeartRate: score?.max_heart_rate ?? null,
    kilojoules: score?.kilojoule ?? null,
    percentRecorded: score?.percent_recorded ?? null,
    distanceMeters: score?.distance_meter ?? null,
    altitudeGainMeters: score?.altitude_gain_meter ?? null,
    altitudeChangeMeters: score?.altitude_change_meter ?? null,
    zoneZeroMilli: zones?.zone_zero_milli ?? null,
    zoneOneMilli: zones?.zone_one_milli ?? null,
    zoneTwoMilli: zones?.zone_two_milli ?? null,
    zoneThreeMilli: zones?.zone_three_milli ?? null,
    zoneFourMilli: zones?.zone_four_milli ?? null,
    zoneFiveMilli: zones?.zone_five_milli ?? null,
    rawJson: JSON.parse(JSON.stringify(workout)),
  };
}
