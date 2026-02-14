type AuthResponse = {
  authenticated: boolean;
  user?: {
    firstName: string | null;
    lastName: string | null;
    username: string | null;
  };
};

const statusEl = document.getElementById("auth-status");
const messageEl = document.getElementById("auth-message");
const logoutBtn = document.getElementById("logout-btn");

const defaultStatus =
  "Start by linking your data source. We currently support Strava OAuth and provide Garmin integration guidance.";

const showMessage = (text: string) => {
  if (!messageEl) {
    return;
  }

  messageEl.textContent = text;
  messageEl.classList.remove("hidden");
};

const handleQueryMessage = () => {
  const params = new URLSearchParams(window.location.search);

  if (params.get("auth") === "error") {
    const reason = params.get("reason") ?? "unknown";
    showMessage(`Strava authentication failed (${reason}).`);
    window.history.replaceState({}, "", "/");
  } else if (params.get("auth") === "required") {
    showMessage("Please log in to access that page.");
    window.history.replaceState({}, "", "/");
  }
};

const loadAuthState = async () => {
  try {
    const response = await fetch("/api/auth/me", {
      credentials: "include",
    });

    if (!response.ok) {
      if (statusEl) {
        statusEl.textContent = defaultStatus;
      }
      return;
    }

    const data = (await response.json()) as AuthResponse;

    if (!data.authenticated || !data.user) {
      return;
    }

    // Already logged in — redirect to dashboard
    window.location.href = "/app/dash";
  } catch {
    if (statusEl) {
      statusEl.textContent = "Unable to load auth state right now.";
    }
  }
};

const initLogout = () => {
  if (!logoutBtn) {
    return;
  }

  logoutBtn.addEventListener("click", async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    });
    window.location.reload();
  });
};

handleQueryMessage();
initLogout();
void loadAuthState();
