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
    <div className="connect-rider">
      {isFirstTime ? (
        <div className="first-sync">
          <div>
            <h2>Bring in your rides.</h2>
            <p>Connect a training account to see your recent efforts and follow your fitness over time.</p>
          </div>
          <div className="flex flex-wrap gap-4">
            {stravaConfigured && <a href="/api/auth/strava">Connect Strava ↗</a>}
            {whoopConfigured && <a href="/api/auth/whoop">Connect WHOOP ↗</a>}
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
