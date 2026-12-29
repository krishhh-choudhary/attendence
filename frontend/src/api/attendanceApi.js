const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");
const ATTENDANCE_ENDPOINT = `${API_BASE_URL}/api/Attendance`;

async function request(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers ?? {}),
      },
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
        : `Request failed (${response.status}).`);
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

export function getAttendanceStatus({ userId, employeeId }) {
  const params = new URLSearchParams();
  if (userId) params.set("userId", String(userId));
  if (employeeId) params.set("employeeId", String(employeeId));
  return request(`${ATTENDANCE_ENDPOINT}/status?${params.toString()}`);
}

export function getAllAttendance({ employeeId, userId, date } = {}) {
  const params = new URLSearchParams();
  if (employeeId) params.set("employeeId", String(employeeId));
  if (userId) params.set("userId", String(userId));
  if (date) params.set("date", date);
  const query = params.toString();
  return request(query ? `${ATTENDANCE_ENDPOINT}?${query}` : ATTENDANCE_ENDPOINT);
}

export function punchIn({ userId, employeeId, employeeName, photoDataUrl, notes }) {
  return request(`${ATTENDANCE_ENDPOINT}/punch-in`, {
    method: "POST",
    body: JSON.stringify({
      userId: userId ?? null,
      employeeId: employeeId ?? null,
      employeeName: employeeName ?? null,
      photoDataUrl: photoDataUrl ?? null,
      notes: notes?.trim() || null,
    }),
  });
}

export function punchOut({ userId, employeeId, notes }) {
  return request(`${ATTENDANCE_ENDPOINT}/punch-out`, {
    method: "POST",
    body: JSON.stringify({
      userId: userId ?? null,
      employeeId: employeeId ?? null,
      notes: notes?.trim() || null,
    }),
  });
}

export function formatPunchTime(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export function formatPunchDate(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDurationMinutes(totalMinutes) {
  if (totalMinutes === null || totalMinutes === undefined) return "—";
  const mins = Math.max(0, Math.round(Number(totalMinutes)));
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hours === 0) return `${rem}m`;
  return `${hours}h ${String(rem).padStart(2, "0")}m`;
}
