import { useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";

interface ServerConfig {
  auth: { strava: boolean; whoop: boolean };
}

export default function ConnectBanner() {
  const [providers, setProviders] = useState<string[]>([]);
  const [config, setConfig] = useState<ServerConfig | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const check = () => {
      const p = (window as any).__cadivProviders as string[] | undefined;
      if (p) {
        setProviders(p);
        setReady(true);
        return true;
      }
      return false;
    };
    if (check()) return;
    const id = setInterval(() => {
      if (check()) clearInterval(id);
    }, 200);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    apiFetch<ServerConfig>("/api/config")
      .then(setConfig)
      .catch(() => {});
  }, []);

  if (!ready || !config) return null;

  const hasStrava = providers.includes("strava");
  const hasWhoop = providers.includes("whoop");
  const stravaConfigured = config.auth.strava;
  const whoopConfigured = config.auth.whoop;

  // Nothing to connect or already connected
  if ((hasStrava || !stravaConfigured) && (hasWhoop || !whoopConfigured))
    return null;
  if (dismissed) return null;

  const isFirstTime = !hasStrava && !hasWhoop;

  return (
    <div className="mb-6 rounded-[4px] border border-[#1e1e1e] bg-graphite">
      {isFirstTime ? (
        /* ── Full welcome onboarding ── */
        <div className="px-6 py-8">
          <div className="mx-auto max-w-lg text-center">
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#2a2a2a] bg-[#111]">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-5 w-5 text-ember"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
            <h2 className="font-display text-xl text-chalk">
              Welcome to Cadiv
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-steel">
              Connect your accounts to unlock training analytics, coaching
              insights, and performance tracking.
            </p>

            <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              {stravaConfigured && !hasStrava && (
                <a
                  href="/api/auth/strava"
                  className="flex items-center gap-2.5 rounded-[3px] bg-[#fc4c02] px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
                >
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <path d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169" />
                  </svg>
                  Connect Strava
                </a>
              )}
              {whoopConfigured && !hasWhoop && (
                <a
                  href="/api/auth/whoop"
                  className="flex items-center gap-2.5 rounded-[3px] border border-[#44b860] px-5 py-2.5 text-sm font-semibold text-[#44b860] transition hover:bg-[#44b860]/10"
                >
                  Connect WHOOP
                </a>
              )}
            </div>

            <div className="mt-5 rounded-[3px] border border-[#1e1e1e] bg-midnight px-4 py-3">
              <div className="flex items-center gap-2.5">
                <div className="h-1.5 w-1.5 rounded-full bg-cyan" />
                <p className="text-xs text-steel">
                  <span className="text-chalk">Training analytics</span> —
                  fitness, fatigue, form & FTP tracking
                </p>
              </div>
              <div className="mt-2 flex items-center gap-2.5">
                <div className="h-1.5 w-1.5 rounded-full bg-cyan" />
                <p className="text-xs text-steel">
                  <span className="text-chalk">AI coaching</span> —
                  personalized plans, daily briefings & feedback
                </p>
              </div>
              <div className="mt-2 flex items-center gap-2.5">
                <div className="h-1.5 w-1.5 rounded-full bg-cyan" />
                <p className="text-xs text-steel">
                  <span className="text-chalk">Ride analysis</span> —
                  performance scores, comparisons & insights
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ── Compact banner for partial connection ── */
        <div className="flex items-center justify-between px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="h-1.5 w-1.5 rounded-full bg-amber" />
            <p className="text-sm text-steel">
              {!hasStrava && stravaConfigured && (
                <>
                  <a
                    href="/api/auth/strava"
                    className="font-semibold text-[#fc4c02] hover:underline"
                  >
                    Link Strava
                  </a>
                  {" to import your cycling data"}
                </>
              )}
              {!hasWhoop && whoopConfigured && hasStrava && (
                <>
                  <a
                    href="/api/auth/whoop"
                    className="font-semibold text-[#44b860] hover:underline"
                  >
                    Link WHOOP
                  </a>
                  {" for recovery & strain data"}
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="text-xs text-steel transition hover:text-chalk"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}
