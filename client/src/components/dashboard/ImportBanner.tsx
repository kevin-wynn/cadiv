import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch, apiPost } from "../../lib/api";

type Provider = "strava" | "whoop";

const PROVIDER_META: Record<
  Provider,
  {
    label: string;
    accent: string;
    accentBg: string;
    badge: string;
    importTitle: string;
    importDesc: string;
    items: { label: string; text: string }[];
    btnLabel: string;
  }
> = {
  strava: {
    label: "Strava",
    accent: "#fc4c02",
    accentBg: "bg-[#fc4c02]/10",
    badge: "S",
    importTitle: "Import Strava Data",
    importDesc:
      "Pull in all your cycling activities from Strava — rides, gravel, MTB, virtual, and more. This runs in the background so you can keep using the app.",
    items: [
      {
        label: "Includes:",
        text: "Road rides, MTB, gravel, e-bike, virtual rides, velodrome",
      },
      {
        label: "Saves:",
        text: "Distance, power, HR, cadence, elevation, maps & more",
      },
      { label: "Track progress:", text: "View import status in Settings" },
    ],
    btnLabel: "Import cycling data",
  },
  whoop: {
    label: "WHOOP",
    accent: "#44b860",
    accentBg: "bg-[#44b860]/10",
    badge: "W",
    importTitle: "Import WHOOP Data",
    importDesc:
      "Pull in all your workouts from WHOOP — strain, heart rate zones, recovery metrics, and more. This runs in the background.",
    items: [
      {
        label: "Includes:",
        text: "All workout types — cycling, running, strength, and more",
      },
      {
        label: "Saves:",
        text: "Strain, heart rate, zone durations, distance, calories",
      },
      { label: "Track progress:", text: "View import status in Settings" },
    ],
    btnLabel: "Import WHOOP data",
  },
};

export default function ImportBanner() {
  const [modal, setModal] = useState<Provider | null>(null);
  const [banners, setBanners] = useState<
    Record<
      string,
      { title: string; detail: string; done: boolean; provider: Provider }
    >
  >({});
  const jobRefs = useRef<Record<string, string>>({}); // jobId -> provider
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPoll = useCallback((jobId?: string) => {
    if (jobId) {
      delete jobRefs.current[jobId];
    }
    if (Object.keys(jobRefs.current).length === 0 && timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const pollJobs = useCallback(async () => {
    const ids = Object.keys(jobRefs.current);
    for (const jobId of ids) {
      const provider = jobRefs.current[jobId] as Provider;
      const meta = PROVIDER_META[provider];
      try {
        const data = await apiFetch<any>(`/api/import/jobs/${jobId}`);
        const job = data.job;
        if (job.status === "running") {
          const detail = job.totalCount
            ? `${job.importedCount ?? 0} of ${job.totalCount} activities imported`
            : "Discovering activities...";
          setBanners((prev) => ({
            ...prev,
            [jobId]: {
              title: `Importing ${meta.label} data...`,
              detail,
              done: false,
              provider,
            },
          }));
        } else if (job.status === "completed") {
          setBanners((prev) => ({
            ...prev,
            [jobId]: {
              title: `${meta.label} import complete`,
              detail: `${job.importedCount} activities imported${job.failedCount > 0 ? `, ${job.failedCount} failed` : ""}`,
              done: true,
              provider,
            },
          }));
          stopPoll(jobId);
        } else if (job.status === "failed") {
          setBanners((prev) => ({
            ...prev,
            [jobId]: {
              title: `${meta.label} import failed`,
              detail: job.error || "An error occurred",
              done: true,
              provider,
            },
          }));
          stopPoll(jobId);
        }
      } catch {
        /* silent */
      }
    }
  }, [stopPoll]);

  const startPoll = useCallback(() => {
    if (timerRef.current) return;
    timerRef.current = setInterval(pollJobs, 3000);
  }, [pollJobs]);

  const trackJob = useCallback(
    (jobId: string, provider: Provider) => {
      const meta = PROVIDER_META[provider];
      jobRefs.current[jobId] = provider;
      setBanners((prev) => ({
        ...prev,
        [jobId]: {
          title: `Importing ${meta.label} data...`,
          detail: "Starting import",
          done: false,
          provider,
        },
      }));
      startPoll();
    },
    [startPoll],
  );

  useEffect(() => {
    (async () => {
      try {
        const data = await apiFetch<any>("/api/import/jobs");
        const jobs: any[] = data.jobs ?? [];

        // Check for active/recent jobs for each provider
        for (const provider of ["strava", "whoop"] as Provider[]) {
          const meta = PROVIDER_META[provider];
          const active = jobs.find(
            (j) =>
              j.provider === provider &&
              (j.status === "pending" || j.status === "running"),
          );
          if (active) {
            jobRefs.current[active.id] = provider;
            const detail = active.totalCount
              ? `${active.importedCount ?? 0} of ${active.totalCount} activities imported`
              : "Discovering activities...";
            setBanners((prev) => ({
              ...prev,
              [active.id]: {
                title: `Importing ${meta.label} data...`,
                detail,
                done: false,
                provider,
              },
            }));
            startPoll();
            continue;
          }
          const recent = jobs.find(
            (j) =>
              j.provider === provider &&
              j.status === "completed" &&
              j.completedAt &&
              Date.now() - new Date(j.completedAt).getTime() < 30000,
          );
          if (recent) {
            setBanners((prev) => ({
              ...prev,
              [recent.id]: {
                title: `${meta.label} import complete`,
                detail: `${recent.importedCount} activities imported`,
                done: true,
                provider,
              },
            }));
            continue;
          }
        }

        // Check import prompts for each provider (only if no active job)
        for (const provider of ["strava", "whoop"] as Provider[]) {
          const hasJob = jobs.some((j) => j.provider === provider);
          if (hasJob) continue;
          try {
            const prompt = await apiFetch<any>(
              `/api/import/${provider}/prompt`,
            );
            if (prompt.shouldPrompt) {
              setModal(provider);
              break; // show one modal at a time
            }
          } catch {
            /* silent */
          }
        }
      } catch {
        /* silent */
      }
    })();
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [startPoll]);

  const triggerImport = async (provider: Provider) => {
    try {
      const data = await apiPost<any>(`/api/import/${provider}`);
      setModal(null);
      if (data.job) {
        trackJob(data.job.id, provider);
      } else {
        const meta = PROVIDER_META[provider];
        setBanners((prev) => ({
          ...prev,
          [`err-${provider}`]: {
            title: `${meta.label} import error`,
            detail: data.error || "Failed to start import",
            done: true,
            provider,
          },
        }));
      }
    } catch {
      setModal(null);
      const meta = PROVIDER_META[modal!];
      setBanners((prev) => ({
        ...prev,
        [`err-${modal}`]: {
          title: `${meta.label} import error`,
          detail: "Network error",
          done: true,
          provider: modal!,
        },
      }));
    }
  };

  const activeBanners = Object.entries(banners);
  const modalMeta = modal ? PROVIDER_META[modal] : null;

  return (
    <>
      {/* Import Modal */}
      {modal && modalMeta && (
        <div className="fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-black/70"
            onClick={() => setModal(null)}
          />
          <div className="relative flex h-full items-center justify-center p-4">
            <div className="w-full max-w-md rounded-[4px] border border-[#2a2a2a] bg-[#111] shadow-card">
              <div className="border-b border-[#1e1e1e] px-6 py-5">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-full ${modalMeta.accentBg}`}
                  >
                    <span
                      className="text-sm font-bold"
                      style={{ color: modalMeta.accent }}
                    >
                      {modalMeta.badge}
                    </span>
                  </div>
                  <div>
                    <h2 className="font-display text-lg text-chalk">
                      {modalMeta.importTitle}
                    </h2>
                    <p className="text-xs text-steel">
                      Your account is connected
                    </p>
                  </div>
                </div>
              </div>
              <div className="px-6 py-5">
                <p className="text-sm leading-relaxed text-steel">
                  {modalMeta.importDesc}
                </p>
                <div className="mt-4 rounded-[3px] border border-[#1e1e1e] bg-midnight px-4 py-3">
                  {modalMeta.items.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center gap-2.5 mt-2 first:mt-0"
                    >
                      <div
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: modalMeta.accent }}
                      />
                      <p className="text-xs text-steel">
                        <span className="text-chalk">{item.label}</span>{" "}
                        {item.text}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-[#1e1e1e] px-6 py-4">
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="text-xs font-medium text-steel transition hover:text-chalk"
                >
                  Not now
                </button>
                <button
                  type="button"
                  onClick={() => triggerImport(modal)}
                  className="rounded-[3px] px-5 py-2.5 text-sm font-semibold text-chalk transition hover:brightness-110"
                  style={{ backgroundColor: modalMeta.accent }}
                >
                  {modalMeta.btnLabel}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Banners */}
      {activeBanners.map(([key, b]) => (
        <div
          key={key}
          className="mb-4 rounded-[4px] border border-[#1e1e1e] bg-graphite px-5 py-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {b.done ? (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-4 w-4"
                  style={{ color: PROVIDER_META[b.provider].accent }}
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
              ) : (
                <div
                  className="h-4 w-4 animate-spin rounded-full border-2 border-steel"
                  style={{ borderTopColor: PROVIDER_META[b.provider].accent }}
                />
              )}
              <div>
                <p className="text-sm font-semibold text-chalk">{b.title}</p>
                <p className="text-xs text-steel">{b.detail}</p>
              </div>
            </div>
            <a
              href="/app/settings"
              className="text-xs font-medium text-steel transition hover:text-chalk"
            >
              View in Settings
            </a>
          </div>
        </div>
      ))}
    </>
  );
}
