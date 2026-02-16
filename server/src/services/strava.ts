import { prisma } from "../lib/db.js";

const STRAVA_API_BASE = "https://www.strava.com/api/v3";

const CYCLING_SPORT_TYPES = new Set([
  "Ride",
  "MountainBikeRide",
  "GravelRide",
  "EBikeRide",
  "EMountainBikeRide",
  "VirtualRide",
  "Velodrome",
  "Handcycle",
]);

interface StravaTokenRefreshResponse {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  expires_in: number;
  token_type: string;
}

export interface StravaSummaryActivity {
  id: number;
  external_id: string | null;
  upload_id: number | null;
  athlete: { id: number };
  name: string;
  distance: number;
  moving_time: number;
  elapsed_time: number;
  total_elevation_gain: number;
  elev_high: number | null;
  elev_low: number | null;
  type: string;
  sport_type: string;
  workout_type: number | null;
  start_date: string;
  start_date_local: string;
  timezone: string | null;
  utc_offset: number | null;
  start_latlng: [number, number] | null;
  end_latlng: [number, number] | null;
  achievement_count: number;
  kudos_count: number;
  comment_count: number;
  athlete_count: number;
  photo_count: number;
  total_photo_count: number;
  map: {
    id: string | null;
    summary_polyline: string | null;
    polyline: string | null;
  } | null;
  trainer: boolean;
  commute: boolean;
  manual: boolean;
  private: boolean;
  flagged: boolean;
  gear_id: string | null;
  device_name: string | null;
  average_speed: number | null;
  max_speed: number | null;
  average_cadence: number | null;
  average_heartrate: number | null;
  max_heartrate: number | null;
  has_heartrate: boolean;
  average_temp: number | null;
  average_watts: number | null;
  max_watts: number | null;
  weighted_average_watts: number | null;
  kilojoules: number | null;
  device_watts: boolean;
  calories: number | null;
  suffer_score: number | null;
  pr_count: number;
  description: string | null;
}

/**
 * Get a valid access token for a user's Strava auth.
 * Refreshes automatically if expired.
 */
export async function getValidAccessToken(userId: string): Promise<string> {
  const auth = await prisma.auth.findFirst({
    where: { userId, provider: "strava" },
  });

  if (!auth || !auth.accessToken || !auth.refreshToken) {
    throw new Error("No Strava auth found for user");
  }

  const now = Math.floor(Date.now() / 1000);
  if (auth.expiresAt && auth.expiresAt > now + 60) {
    return auth.accessToken;
  }

  // Token expired or about to expire — refresh
  const clientId = process.env.STRAVA_CLIENT_ID;
  const clientSecret = process.env.STRAVA_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error("Strava client credentials not configured");
  }

  const response = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
      refresh_token: auth.refreshToken,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Strava token refresh failed: ${response.status} ${body}`);
  }

  const data = (await response.json()) as StravaTokenRefreshResponse;

  await prisma.auth.update({
    where: { id: auth.id },
    data: {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: data.expires_at,
      tokenType: data.token_type,
    },
  });

  return data.access_token;
}

/**
 * Fetch a single page of athlete activities from Strava.
 */
async function fetchActivitiesPage(
  accessToken: string,
  page: number,
  perPage: number = 200,
  after?: number,
): Promise<StravaSummaryActivity[]> {
  const url = new URL(`${STRAVA_API_BASE}/athlete/activities`);
  url.searchParams.set("page", String(page));
  url.searchParams.set("per_page", String(perPage));
  if (after) url.searchParams.set("after", String(after));

  const response = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (response.status === 429) {
    // Rate limited — wait and retry
    const retryAfter = Number(response.headers.get("retry-after") || 60);
    console.log(`Strava rate limited, waiting ${retryAfter}s...`);
    await new Promise((resolve) => setTimeout(resolve, retryAfter * 1000));
    return fetchActivitiesPage(accessToken, page, perPage, after);
  }

  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `Strava activities fetch failed: ${response.status} ${body}`,
    );
  }

  return (await response.json()) as StravaSummaryActivity[];
}

/**
 * Fetch ALL cycling activities from Strava for a user, paginating through all pages.
 * Returns only activities matching cycling sport types.
 */
export async function fetchAllCyclingActivities(
  accessToken: string,
): Promise<StravaSummaryActivity[]> {
  const allActivities: StravaSummaryActivity[] = [];
  let page = 1;
  const perPage = 200;

  while (true) {
    console.log(`Fetching Strava activities page ${page}...`);
    const activities = await fetchActivitiesPage(accessToken, page, perPage);

    if (activities.length === 0) break;

    const cycling = activities.filter((a) =>
      CYCLING_SPORT_TYPES.has(a.sport_type),
    );
    allActivities.push(...cycling);

    if (activities.length < perPage) break;
    page++;
  }

  return allActivities;
}

/**
 * Fetch cycling activities created after a given epoch (for incremental sync).
 * Returns only activities matching cycling sport types.
 */
export async function fetchCyclingActivitiesAfter(
  accessToken: string,
  afterEpoch: number,
): Promise<StravaSummaryActivity[]> {
  const allActivities: StravaSummaryActivity[] = [];
  let page = 1;
  const perPage = 200;

  while (true) {
    const activities = await fetchActivitiesPage(
      accessToken,
      page,
      perPage,
      afterEpoch,
    );
    if (activities.length === 0) break;

    const cycling = activities.filter((a) =>
      CYCLING_SPORT_TYPES.has(a.sport_type),
    );
    allActivities.push(...cycling);

    if (activities.length < perPage) break;
    page++;
  }

  return allActivities;
}

/**
 * Map a Strava summary activity to our DB shape.
 */
export function mapActivityToDbRow(
  userId: string,
  activity: StravaSummaryActivity,
) {
  return {
    userId,
    stravaId: BigInt(activity.id),
    uploadId: activity.upload_id ? BigInt(activity.upload_id) : null,
    externalId: activity.external_id,
    athleteId: BigInt(activity.athlete.id),
    name: activity.name,
    description: activity.description ?? null,
    distance: activity.distance,
    movingTime: activity.moving_time,
    elapsedTime: activity.elapsed_time,
    totalElevationGain: activity.total_elevation_gain,
    elevHigh: activity.elev_high,
    elevLow: activity.elev_low,
    type: activity.type,
    sportType: activity.sport_type,
    workoutType: activity.workout_type,
    startDate: new Date(activity.start_date),
    startDateLocal: new Date(activity.start_date_local),
    timezone: activity.timezone,
    utcOffset: activity.utc_offset,
    startLatlng: activity.start_latlng ?? [],
    endLatlng: activity.end_latlng ?? [],
    achievementCount: activity.achievement_count ?? 0,
    kudosCount: activity.kudos_count ?? 0,
    commentCount: activity.comment_count ?? 0,
    athleteCount: activity.athlete_count ?? 1,
    photoCount: activity.photo_count ?? 0,
    totalPhotoCount: activity.total_photo_count ?? 0,
    mapId: activity.map?.id ?? null,
    mapSummaryPolyline: activity.map?.summary_polyline ?? null,
    mapPolyline: activity.map?.polyline ?? null,
    trainer: activity.trainer ?? false,
    commute: activity.commute ?? false,
    manual: activity.manual ?? false,
    private: activity.private ?? false,
    flagged: activity.flagged ?? false,
    gearId: activity.gear_id,
    deviceName: activity.device_name,
    averageSpeed: activity.average_speed,
    maxSpeed: activity.max_speed,
    averageCadence: activity.average_cadence,
    averageHeartrate: activity.average_heartrate,
    maxHeartrate: activity.max_heartrate,
    hasHeartrate: activity.has_heartrate ?? false,
    averageTemp: activity.average_temp,
    averageWatts: activity.average_watts,
    maxWatts: activity.max_watts,
    weightedAverageWatts: activity.weighted_average_watts,
    kilojoules: activity.kilojoules,
    deviceWatts: activity.device_watts ?? false,
    calories: activity.calories,
    sufferScore: activity.suffer_score,
    prCount: activity.pr_count ?? 0,
    rawJson: JSON.parse(JSON.stringify(activity)),
  };
}
