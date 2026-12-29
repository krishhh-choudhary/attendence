const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");
const LOGIN_ENDPOINT = `${API_BASE_URL}/api/Auth/login`;
const REGISTER_ENDPOINT = `${API_BASE_URL}/api/Auth/register`;
const SESSION_KEY = "attendly-auth-session";

async function authPost(endpoint, payload, fallbackLabel) {
  let response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      "Could not reach the backend API. Make sure Attendanceapi is running on http://localhost:5270.",
    );
  }

  const contentType = response.headers.get("content-type") ?? "";
  let body = null;
  if (contentType.includes("application/json")) {
    body = await response.json().catch(() => null);
  } else {
    const text = await response.text().catch(() => "");
    if (text) body = { message: text };
  }

  if (!response.ok) {
    let message =
      body?.message ||
      body?.title ||
      (response.status >= 500
        ? "Could not reach the backend API. Make sure Attendanceapi is running on http://localhost:5270."
        : `${fallbackLabel} failed (${response.status}).`);
    if (body?.errors && typeof body.errors === "object") {
      const messages = Object.values(body.errors).flat().filter(Boolean);
      if (messages.length > 0) message = messages.join(" ");
    }
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return body;
}

export function loginUser({ email, password, role }) {
  return authPost(
    LOGIN_ENDPOINT,
    {
      email: email.trim(),
      password,
      role,
    },
    "Login",
  );
}

export function registerUser({ fullName, email, password }) {
  return authPost(
    REGISTER_ENDPOINT,
    {
      fullName: fullName.trim(),
      email: email.trim(),
      password,
    },
    "Registration",
  );
}

export function saveSession(session, rememberMe) {
  clearSession();
  try {
    const storage = rememberMe ? window.localStorage : window.sessionStorage;
    storage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota/availability errors.
  }
}

export function loadSession() {
  for (const storage of [window.localStorage, window.sessionStorage]) {
    try {
      const raw = storage.getItem(SESSION_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.role || !parsed.user) {
        storage.removeItem(SESSION_KEY);
        continue;
      }
      if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() <= Date.now()) {
        storage.removeItem(SESSION_KEY);
        continue;
      }
      return parsed;
    } catch {
      // Ignore invalid stored sessions.
    }
  }
  return null;
}

export function clearSession() {
  try {
    window.localStorage.removeItem(SESSION_KEY);
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage errors.
  }
}
