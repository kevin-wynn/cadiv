import { useState, useEffect, useCallback, useRef } from "react";
import { apiPost, apiFetch } from "../../lib/api";

export default function ImportBanner() {
  const [modal, setModal] = useState(false);
  const [banner, setBanner] = useState<{ title: string; detail: string; done: boolean } | null>(null);
  const jobIdRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPoll = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    jobIdRef.current = null;
  }, []);

  const startPoll = useCallback(() => {
    if (timerRef.current) return;
    timerRef.current = setInterval(async () => {
      if (!jobIdRef.current) return;
      try {
        const data = await apiFetch<any>(`/api/import/jobs/${jobIdRef.current}`);
        const job = data.job;
        if (job.status === "running") {
          const detail = job.totalCount ? `${job.importedCount ?? 0} of ${job.totalCount} activities imported` : "Discovering activities...";
          setBanner({ title: "Importing Strava data...", detail, done: false });
        } else if (job.status === "completed") {
          setBanner({ title: "Import complete", detail: `${job.importedCount} activities imported${job.failedCount > 0 ? `, ${job.failedCount} failed` : ""}`, done: true });
          stopPoll();
        } else if (job.status === "failed") {
          setBanner({ title: "Import failed", detail: job.error || "An error occurred", done: true });
          stopPoll();
        }
      } catch { /* silent */ }
    }, 3000);
  }, [stopPoll]);

  useEffect(() => {
    (async () => {
      try {
        const data = await apiFetch<any>("/api/import/jobs");
        const active = data.jobs?.find((j: any) => j.provider === "strava" && (j.status === "pending" || j.status === "running"));
        if (active) {
          jobIdRef.current = active.id;
          const detail = active.totalCount ? `${active.importedCount ?? 0} of ${active.totalCount} activities imported` : "Discovering activities...";
          setBanner({ title: "Importing Strava data...", detail, done: false });
          startPoll();
          return;
        }
        const recent = data.jobs?.find((j: any) => j.provider === "strava" && j.status === "completed" && j.completedAt && Date.now() - new Date(j.completedAt).getTime() < 30000);
        if (recent) {
          setBanner({ title: "Import complete", detail: `${recent.importedCount} activities imported`, done: true });
          return;
        }
        const prompt = await apiFetch<any>("/api/import/strava/prompt");
        if (prompt.shouldPrompt) setModal(true);
      } catch { /* silent */ }
    })();
    return () => stopPoll();
  }, [startPoll, stopPoll]);

  const triggerImport = async () => {
    try {
      const data = await apiPost<any>("/api/import/strava");
      setModal(false);
      if (data.job) {
        jobIdRef.current = data.job.id;
        setBanner({ title: "Importing Strava data...", detail: "Starting import", done: false });
        startPoll();
      } else {
        setBanner({ title: "Import error", detail: data.error || "Failed to start import", done: true });
      }
    } catch {
      setModal(false);
      setBanner({ title: "Import error", detail: "Network error", done: true });
    }
  };

  return (
    <>
      {/* Modal */}
      {modal && (
        <div className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/70" onClick={() => setModal(false)} />
          <div className="relative flex h-full items-center justify-center p-4">
            <div className="w-full max-w-md rounded-[4px] border border-[#2a2a2a] bg-[#111] shadow-card">
              <div className="border-b border-[#1e1e1e] px-6 py-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#fc4c02]/10">
                    <span className="text-sm font-bold text-ember">S</span>
                  </div>
                  <div>
                    <h2 className="font-display text-lg text-chalk">Import Strava Data</h2>
                    <p className="text-xs text-steel">Your account is connected</p>
                  </div>
                </div>
              </div>
              <div className="px-6 py-5">
                <p className="text-sm leading-relaxed text-steel">
                  Pull in all your cycling activities from Strava — rides, gravel, MTB, virtual, and more. This runs in the background so you can keep using the app.
                </p>
                <div className="mt-4 rounded-[3px] border border-[#1e1e1e] bg-midnight px-4 py-3">
                  {[
                    { label: "Includes:", text: "Road rides, MTB, gravel, e-bike, virtual rides, velodrome" },
                    { label: "Saves:", text: "Distance, power, HR, cadence, elevation, maps & more" },
                    { label: "Track progress:", text: "View import status in Settings" },
                  ].map((item) => (
                    <div key={item.label} className="flex items-center gap-2.5 mt-2 first:mt-0">
                      <div className="h-1.5 w-1.5 rounded-full bg-glow" />
                      <p className="text-xs text-steel"><span className="text-chalk">{item.label}</span> {item.text}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-[#1e1e1e] px-6 py-4">
                <button type="button" onClick={() => setModal(false)} className="text-xs font-medium text-steel transition hover:text-chalk">Not now</button>
                <button type="button" onClick={triggerImport} className="rounded-[3px] bg-ember px-5 py-2.5 text-sm font-semibold text-chalk transition hover:brightness-110">Import cycling data</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Banner */}
      {banner && (
        <div className="mb-6 rounded-[4px] border border-[#1e1e1e] bg-graphite px-5 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {banner.done ? (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-glow" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
              ) : (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-steel border-t-ember" />
              )}
              <div>
                <p className="text-sm font-semibold text-chalk">{banner.title}</p>
                <p className="text-xs text-steel">{banner.detail}</p>
              </div>
            </div>
            <a href="/app/settings" className="text-xs font-medium text-steel transition hover:text-chalk">View in Settings</a>
          </div>
        </div>
      )}
    </>
  );
}
