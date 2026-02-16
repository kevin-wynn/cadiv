type AuthResponse = {
  authenticated: boolean;
  user?: {
    firstName: string | null;
    lastName: string | null;
    username: string | null;
  };
};

const messageEl = document.getElementById("auth-message");
const loginForm = document.getElementById(
  "login-form",
) as HTMLFormElement | null;
const loginBtn = document.getElementById(
  "login-btn",
) as HTMLButtonElement | null;
const loginBtnText = document.getElementById("login-btn-text");
const loginSpinner = document.getElementById("login-spinner");

const showMessage = (text: string) => {
  if (!messageEl) return;
  messageEl.textContent = text;
  messageEl.classList.remove("hidden");
};

const hideMessage = () => {
  if (!messageEl) return;
  messageEl.classList.add("hidden");
};

const setLoading = (loading: boolean) => {
  if (loginBtn) loginBtn.disabled = loading;
  if (loginBtnText) loginBtnText.classList.toggle("hidden", loading);
  if (loginSpinner) loginSpinner.classList.toggle("hidden", !loading);
};

const handleQueryMessage = () => {
  const params = new URLSearchParams(window.location.search);

  if (params.get("auth") === "error") {
    const reason = params.get("reason") ?? "unknown";
    showMessage(`Authentication failed (${reason}).`);
    window.history.replaceState({}, "", "/");
  } else if (params.get("auth") === "required") {
    showMessage("Please log in to access that page.");
    window.history.replaceState({}, "", "/");
  }
};

const loadAuthState = async () => {
  try {
    const response = await fetch("/api/auth/me", { credentials: "include" });
    if (!response.ok) return;
    const data = (await response.json()) as AuthResponse;
    if (data.authenticated && data.user) {
      window.location.href = "/app/dash";
    }
  } catch {
    // not logged in
  }
};

const initLoginForm = () => {
  if (!loginForm) return;

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideMessage();
    setLoading(true);

    const formData = new FormData(loginForm);
    const username = (formData.get("username") as string)?.trim();
    const password = formData.get("password") as string;

    if (!username || !password) {
      showMessage("Username and password are required.");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        showMessage(data.error || "Login failed.");
        setLoading(false);
        return;
      }

      window.location.href = "/app/dash";
    } catch {
      showMessage("Could not reach the server. Try again.");
      setLoading(false);
    }
  });
};

handleQueryMessage();
initLoginForm();
void loadAuthState();
