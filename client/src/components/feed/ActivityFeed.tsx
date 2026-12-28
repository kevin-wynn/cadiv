import { onRiderReady } from "../../lib/api";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  fmtDate,
  fmtDistance,
  fmtDistanceUnit,
  fmtDuration,
  fmtElevation,
  fmtElevationUnit,
  fmtFullDate,
  fmtSpeed,
  fmtSpeedUnit,
} from "../../lib/format";
import type { Activity, DayWeather, FeedResponse } from "../../lib/types";
import RideMap from "../shared/RideMap";
import { WeatherBadgeCompact } from "../shared/WeatherBadge";

// ---- Metric visual config ----
const METRIC_META: Record<
  string,
  {
    color: string;
    icon: React.ReactNode;
  }
> = {
  Distance: {
    color: "#6ee6ff",
    icon: (
      <svg
        width="10"
        height="10"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polyline points="4 17 8 11 12 15 20 7" />
        <polyline points="16 7 20 7 20 11" />
      </svg>
    ),
  },
  Time: {
    color: "#f0a050",
    icon: (
      <svg
        width="10"
        height="10"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    ),
  },
  Elevation: {
    color: "#4ade80",
    icon: (
      <svg
        width="10"
        height="10"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 20l5-12 3 5 4-9 4 16" />
      </svg>
    ),
  },
  "Avg Power": {
    color: "#ff4d1f",
    icon: (
      <svg
        width="10"
        height="10"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M13 2L4 14h7l-2 8 9-12h-7l2-8z" />
      </svg>
    ),
  },
  NP: {
    color: "#ff4d1f",
    icon: (
      <svg
        width="10"
        height="10"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M13 2L4 14h7l-2 8 9-12h-7l2-8z" />
      </svg>
    ),
  },
  "Avg HR": {
    color: "#ff6b6b",
    icon: (
      <svg
        width="10"
        height="10"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 000-7.78z" />
      </svg>
    ),
  },
  "Avg Speed": {
    color: "#a78bfa",
    icon: (
      <svg
        width="10"
        height="10"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      >
        <path d="M17.7 7.7A2.5 2.5 0 0119 12H2" />
        <path d="M9.6 4.6A2 2 0 0111 8H2" />
        <path d="M12.6 19.4A2 2 0 0014 16H2" />
      </svg>
    ),
  },
  Cadence: {
    color: "#60a5fa",
    icon: (
      <svg
        width="10"
        height="10"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M21 12a9 9 0 11-6.5-8.65" />
        <path d="M21 3v4h-4" />
      </svg>
    ),
  },
  Energy: {
    color: "#f59e0b",
    icon: (
      <svg
        width="10"
        height="10"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 2c-2 4-6 6-6 11a6 6 0 0012 0c0-5-4-7-6-11z" />
      </svg>
    ),
  },
};

const DEFAULT_META = {
  color: "#6ee6ff",
  icon: null,
};

// ---- Ride type → route color mapping ----
const RIDE_TYPE_ROUTE_COLORS: Record<string, string> = {
  recovery: "#3a5a3a",
  endurance: "#6ee6ff",
  tempo: "#f0a050",
  threshold: "#ff6b6b",
  race: "#c060ff",
};

function rideTypeRouteColor(rideType?: string | null): string {
  if (!rideType) return "#6ee6ff";
  return RIDE_TYPE_ROUTE_COLORS[rideType] || "#6ee6ff";
}

// ---- Source badges (Strava / Whoop logos) ----
const STRAVA_COLOR = "#FC4C02";
const WHOOP_COLOR = "#44B4A6";

function StravaIcon({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={STRAVA_COLOR}>
      <path d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169" />
    </svg>
  );
}

function WhoopIcon({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" stroke={WHOOP_COLOR} strokeWidth="2.5" />
      <circle cx="12" cy="12" r="5" stroke={WHOOP_COLOR} strokeWidth="2" />
    </svg>
  );
}

function SourceBadges({ sources }: { sources?: ("strava" | "whoop")[] }) {
  if (!sources || sources.length <= 1) return null;
  return (
    <span className="inline-flex items-center gap-1 border border-[#222] rounded-sm px-1.5 py-0.5 bg-[#111]">
      {sources.includes("strava") && <StravaIcon size={11} />}
      {sources.includes("whoop") && <WhoopIcon size={11} />}
    </span>
  );
}

// ---- Sport badge helpers ----
function sportBadgeClass(sportType: string): string {
  const base =
    "inline-flex items-center gap-1 text-[0.65rem] font-bold tracking-[0.1em] uppercase border rounded-sm px-1.5 py-px bg-[#111]";
  if (sportType === "MountainBikeRide" || sportType === "EMountainBikeRide")
    return `${base} text-[#8b6e4e] border-[#3a2e22]`;
  if (sportType === "GravelRide")
    return `${base} text-[#7a8b6e] border-[#2e3a22]`;
  if (sportType === "VirtualRide")
    return `${base} text-[#6e7a8b] border-[#222e3a]`;
  if (sportType === "EBikeRide")
    return `${base} text-[#8b6e8b] border-[#3a223a]`;
  return `${base} text-[#6a6a6a] border-[#222]`;
}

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
  const meta = METRIC_META[label] || DEFAULT_META;
  return (
    <div>
      <div className="flex items-center gap-1">
        <span
          className="inline-flex shrink-0 opacity-85"
          style={{ color: meta.color }}
        >
          {meta.icon}
        </span>
        <p className="text-[0.7rem] uppercase tracking-[0.14em] text-steel">
          {label}
        </p>
      </div>
      <p className="mt-1 text-chalk">
        {value}
        <span className="ml-0.5 text-[0.8rem] font-sans font-medium tracking-normal text-steel">
          {unit}
        </span>
      </p>
    </div>
  );
}

// ---- Insight callout ----
function InsightCallout({ insight }: { insight: Activity["cadivInsight"] }) {
  if (!insight) return null;
  const t = insight.type;
  const bg =
    t === "positive"
      ? "bg-[#071215] border-[#0e2a30]"
      : t === "improvement"
        ? "bg-[#120f07] border-[#2a2215]"
        : "bg-[#0e0e10] border-[#1e1e22]";
  const tc =
    t === "positive"
      ? "text-[#8edbe8]"
      : t === "improvement"
        ? "text-[#d4b878]"
        : "text-[#aaa]";
  const ac =
    t === "positive"
      ? "text-glow"
      : t === "improvement"
        ? "text-[#e8b84d]"
        : "text-[#666]";
  return (
    <div className={`px-4 py-3 border-t ${bg}`}>
      <div className="flex items-center gap-1.5 mb-1">
        <span
          className={`text-[0.6rem] font-bold uppercase tracking-[0.14em] ${ac}`}
        >
          Cadiv Analysis
        </span>
      </div>
      <p className={`text-[0.78rem] leading-relaxed font-medium ${tc}`}>
        {insight.text}
      </p>
    </div>
  );
}

// ---- Single ride card ----
function RideCard({
  activity,
  weather,
}: {
  activity: Activity;
  weather?: DayWeather;
}) {
  const hasMap = !!activity.mapSummaryPolyline;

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
      label: activity.weightedAverageWatts ? "NP" : "Avg Power",
      value: String(
        activity.weightedAverageWatts || Math.round(activity.averageWatts),
      ),
      unit: "w",
    });
  }
  if (activity.averageHeartrate)
    metrics.push({
      label: "Avg HR",
      value: String(Math.round(activity.averageHeartrate)),
      unit: "bpm",
    });
  if (activity.averageSpeed)
    metrics.push({
      label: "Avg Speed",
      value: fmtSpeed(activity.averageSpeed),
      unit: fmtSpeedUnit(),
    });
  if (activity.averageCadence)
    metrics.push({
      label: "Cadence",
      value: String(Math.round(activity.averageCadence)),
      unit: "rpm",
    });
  if (activity.kilojoules)
    metrics.push({
      label: "Energy",
      value: String(Math.round(activity.kilojoules)),
      unit: "kJ",
    });

  return (
    <a
      href={`/app/activity/${activity.id}`}
      className="ride-entry group"
    >
      {hasMap ? (
        <RideMap
          polyline={activity.mapSummaryPolyline!}
          height={200}
          strokeColor={rideTypeRouteColor(activity.rideType)}
        />
      ) : (
        <div className="trainer-line" aria-hidden="true" />
      )}

      <div className="entry-top">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate font-display text-base text-chalk">
              {activity.name}
            </h3>
            <p
              className="mt-0.5 text-[0.75rem] text-steel"
              title={fmtFullDate(activity.startDateLocal)}
            >
              {fmtDate(activity.startDateLocal)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
            <SourceBadges sources={activity.sources} />
            {weather && <WeatherBadgeCompact weather={weather} />}
            <span className={sportBadgeClass(activity.sportType)}>
              {SPORT_LABELS[activity.sportType] || activity.sportType}
            </span>
            {activity.prCount > 0 && (
              <span className="inline-flex items-center gap-0.5 text-[0.6rem] font-bold tracking-[0.08em] uppercase text-ember border border-[#3a1a0f] rounded-sm px-1.5 py-px bg-[#1a0f09]">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="inline h-2.5 w-2.5"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path d="M10 2l2.09 6.26H18l-5 3.64L14.18 18 10 14.27 5.82 18 7 11.9 2 8.26h5.91L10 2z" />
                </svg>
                {activity.prCount} PR{activity.prCount > 1 ? "s" : ""}
              </span>
            )}
          </div>
        </div>
      </div>

      {(window as any).__cadivPrefs?.showInsightsInFeed !== false && (
        <InsightCallout insight={activity.cadivInsight} />
      )}

      <div className="ride-metrics">
        {metrics.map((m) => (
          <MetricCell
            key={m.label}
            label={m.label}
            value={m.value}
            unit={m.unit}
          />
        ))}
      </div>

      {/* Whoop strain strip for merged activities */}
      {activity.strain != null && activity.sources?.includes("whoop") && (
        <div className="flex items-center gap-2 px-4 py-2 bg-[#0d1514] border-t border-[#1a2a28]">
          <WhoopIcon size={10} />
          <span
            className="text-[0.6rem] font-bold uppercase tracking-[0.12em]"
            style={{ color: WHOOP_COLOR }}
          >
            Strain
          </span>
          <span className="font-display text-[0.8rem] font-bold text-chalk">
            {activity.strain.toFixed(1)}
          </span>
          {activity.zoneDurations && (
            <div className="flex-1 flex items-center gap-px ml-2 h-1.5 rounded-sm overflow-hidden">
              {[
                {
                  val:
                    activity.zoneDurations.zone0 + activity.zoneDurations.zone1,
                  color: "#2d4a2d",
                },
                { val: activity.zoneDurations.zone2, color: "#38a56e" },
                { val: activity.zoneDurations.zone3, color: "#d49040" },
                { val: activity.zoneDurations.zone4, color: "#e05555" },
                { val: activity.zoneDurations.zone5, color: "#a855f7" },
              ].map((z, i) => {
                const total = Object.values(activity.zoneDurations!).reduce(
                  (s, v) => s + v,
                  0,
                );
                const pct = total > 0 ? (z.val / total) * 100 : 0;
                return pct > 0 ? (
                  <div
                    key={i}
                    style={{ width: `${pct}%`, background: z.color }}
                    className="h-full"
                  />
                ) : null;
              })}
            </div>
          )}
        </div>
      )}
    </a>
  );
}

// ---- Activity Feed ----
export default function ActivityFeed() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [weatherMap, setWeatherMap] = useState<Record<string, DayWeather>>({});
  const pageRef = useRef(1);
  const loadingRef = useRef(false);

  const loadPage = useCallback(async (page: number) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    try {
      const res = await fetch(`/api/activities/feed?page=${page}&limit=15`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch");
      const raw = await res.json();
      // Map unified feed shape → Activity interface
      const mapped: Activity[] = (raw.activities ?? []).map((a: any) => ({
        ...a,
        startDateLocal: a.startDateLocal ?? a.startDate,
        totalElevationGain: a.elevationGain ?? a.totalElevationGain ?? 0,
        distance: a.distance ?? 0,
        movingTime: a.movingTime ?? 0,
      }));
      const data: FeedResponse = {
        activities: mapped,
        pagination: raw.pagination,
      };
      setActivities((prev) =>
        page === 1 ? data.activities : [...prev, ...data.activities],
      );
      setHasMore(page < data.pagination.totalPages);

      // Fetch weather for new activities
      const ids = data.activities.map((a: Activity) => a.id);
      if (ids.length > 0) {
        fetch("/api/weather/batch", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ activityIds: ids }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d?.weather) {
              setWeatherMap((prev) => ({ ...prev, ...d.weather }));
            }
          })
          .catch(() => {});
      }
    } catch (err) {
      console.error("Error loading activity feed:", err);
    } finally {
      setLoading(false);
      loadingRef.current = false;
    }
  }, []);

  useEffect(() => onRiderReady(() => loadPage(1)), [loadPage]);

  const loadMore = () => {
    pageRef.current++;
    loadPage(pageRef.current);
  };

  if (loading) {
    return (
      <section className="min-w-0">
        <h2 className="mb-4 font-display text-sm uppercase tracking-[0.14em] text-steel">
          Recent rides
        </h2>
        <div className="flex items-center justify-center py-16">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#2a2a2a] border-t-ember" />
        </div>
      </section>
    );
  }

  if (activities.length === 0) {
    return (
      <section className="min-w-0">
        <h2 className="mb-4 font-display text-sm uppercase tracking-[0.14em] text-steel">
          Recent rides
        </h2>
        <div className="empty-ride">
          <p>Your first ride goes here.</p>
          <a href="/app/settings#connections">Connect Strava or check imports ↗</a>
        </div>
      </section>
    );
  }

  return (
    <section className="min-w-0">
      <h2 className="mb-4 font-display text-sm uppercase tracking-[0.14em] text-steel">
        Recent rides
      </h2>
      <div className="space-y-4">
        {activities.map((a) => (
          <RideCard key={a.id} activity={a} weather={weatherMap[a.id]} />
        ))}
      </div>
      {hasMore && (
        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={loadMore}
            className="rounded-[3px] border border-[#2a2a2a] bg-[#111] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-steel transition hover:border-[#404040] hover:text-chalk"
          >
            Load more rides
          </button>
        </div>
      )}
    </section>
  );
}
