import { useEffect, useRef, useState } from "react";
import { apiFetch, apiPost } from "../../lib/api";
import type { AppNotification, NotificationsResponse } from "../../lib/types";

const POLL_INTERVAL = 30_000; // 30s

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

const PROVIDER_ICON: Record<string, string> = {
  strava: "S",
  whoop: "W",
};

export default function NotificationBell() {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  async function fetchNotifications() {
    try {
      const data = await apiFetch<NotificationsResponse>(
        "/api/notifications?limit=10",
      );
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      // silent fail
    }
  }

  useEffect(() => {
    fetchNotifications();
    const timer = setInterval(fetchNotifications, POLL_INTERVAL);
    return () => clearInterval(timer);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  async function handleOpen() {
    setOpen((prev) => !prev);
    if (!open && unreadCount > 0) {
      await apiPost("/api/notifications/read");
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    }
  }

  async function handleDismiss(id: string) {
    await apiPost(`/api/notifications/${id}/dismiss`);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    setUnreadCount((prev) => Math.max(0, prev - 1));
  }

  async function handleDismissAll() {
    await apiPost("/api/notifications/dismiss-all");
    setNotifications([]);
    setUnreadCount(0);
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={handleOpen}
        className="relative flex h-8 w-8 items-center justify-center rounded-[3px] border border-[#2a2a2a] bg-[#171717] text-steel transition hover:border-[#404040] hover:text-chalk"
        aria-label="Notifications"
      >
        {/* Bell icon */}
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 13a2 2 0 0 0 4 0" />
          <path d="M12.5 10.5c-.7-.7-1.5-1.2-1.5-4.5a3 3 0 0 0-6 0c0 3.3-.8 3.8-1.5 4.5h9Z" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-ember px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="notification-panel absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-[4px] border border-[#2a2a2a] bg-graphite shadow-xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#1e1e1e] px-4 py-2.5">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-steel">
              Notifications
            </span>
            {notifications.length > 0 && (
              <button
                onClick={handleDismissAll}
                className="text-[11px] text-steel transition hover:text-chalk"
              >
                Clear all
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-steel">
                No notifications
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`group flex gap-3 border-b border-[#1a1a1a] px-4 py-3 transition ${
                    !n.read ? "bg-[#141414]" : ""
                  }`}
                >
                  {/* Provider badge */}
                  <div
                    className={`mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      n.meta?.provider === "strava"
                        ? "bg-[#FC4C02]/15 text-[#FC4C02]"
                        : n.meta?.provider === "whoop"
                          ? "bg-[#00F19F]/15 text-[#00F19F]"
                          : "bg-ember/15 text-ember"
                    }`}
                  >
                    {n.meta?.provider
                      ? PROVIDER_ICON[n.meta.provider] || "?"
                      : "●"}
                  </div>

                  {/* Content */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[13px] font-medium text-chalk">
                        {n.title}
                      </p>
                      <button
                        onClick={() => handleDismiss(n.id)}
                        className="mt-0.5 flex-shrink-0 text-steel opacity-0 transition hover:text-chalk group-hover:opacity-100"
                        aria-label="Dismiss"
                      >
                        <svg
                          width="12"
                          height="12"
                          viewBox="0 0 12 12"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        >
                          <path d="M2 2l8 8M10 2l-8 8" />
                        </svg>
                      </button>
                    </div>
                    <p className="mt-0.5 text-xs text-steel">{n.body}</p>
                    <p className="mt-1 text-[10px] text-[#555]">
                      {timeAgo(n.createdAt)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
