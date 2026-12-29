const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");
const EMPLOYEES_ENDPOINT = `${API_BASE_URL}/api/Employee`;

export function formatEmployeeCode(employeeId) {
  const numericId = Number(employeeId);
  if (!Number.isFinite(numericId) || numericId <= 0) return String(employeeId ?? "");
  return `EMP-${String(numericId).padStart(3, "0")}`;
}

export function toDateInputValue(value) {
  if (!value) return "";
  const str = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  const date = new Date(str);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function mapEmployeeFromApi(dto) {
  const employeeId = Number(dto.employeeId);
  const isActive = Boolean(dto.isActive);
  return {
    employeeId,
    id: formatEmployeeCode(employeeId),
    name: dto.fullName ?? "",
    email: dto.email ?? "",
    department: dto.department ?? "",
    designation: dto.designation ?? "",
    joiningDate: toDateInputValue(dto.joiningDate),
    isActive,
    status: isActive ? "Active" : "Inactive",
    hasLogin: Boolean(dto.hasLogin),
  };
}

export function mapEmployeeToApi(form, employeeId) {
  const payload = {
    fullName: form.name.trim(),
    email: form.email.trim(),
    department: form.department.trim(),
    designation: form.designation.trim(),
    joiningDate: form.joiningDate,
    isActive: form.status === "Active",
  };

  if (employeeId !== undefined && employeeId !== null) {
    payload.employeeId = Number(employeeId);
  }

  if (form.password) {
    payload.password = form.password;
  }

  return payload;
}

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

  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      try {
        const errorBody = await response.json();
        if (errorBody?.message) {
          message = errorBody.message;
        } else if (errorBody?.errors && typeof errorBody.errors === "object") {
          const messages = Object.values(errorBody.errors).flat().filter(Boolean);
          if (messages.length > 0) message = messages.join(" ");
        } else if (errorBody?.title) {
          message = errorBody.title;
        } else if (typeof errorBody === "string") {
          message = errorBody;
        }
      } catch {
        // Ignore JSON parse failures and keep default message.
      }
    } else {
      const text = await response.text().catch(() => "");
      if (text) {
        message = text;
      } else if (response.status >= 500) {
        message =
          "Could not reach the backend API. Make sure Attendanceapi is running on http://localhost:5270.";
      }
    }
    throw new Error(message);
  }

  return response;
}

export async function getEmployees() {
  const response = await request(EMPLOYEES_ENDPOINT);
  const data = await response.json();
  if (!Array.isArray(data)) {
    throw new Error("Unexpected response format from the employees API.");
  }
  return data.map(mapEmployeeFromApi);
}

export async function getEmployeeById(employeeId) {
  const response = await request(`${EMPLOYEES_ENDPOINT}/${employeeId}`);
  const data = await response.json();
  return mapEmployeeFromApi(data);
}

export async function createEmployee(form) {
  const response = await request(EMPLOYEES_ENDPOINT, {
    method: "POST",
    body: JSON.stringify(mapEmployeeToApi(form)),
  });
  const data = await response.json();
  return mapEmployeeFromApi(data);
}

export async function updateEmployee(employeeId, form) {
  const response = await request(`${EMPLOYEES_ENDPOINT}/${employeeId}`, {
    method: "PUT",
    body: JSON.stringify(mapEmployeeToApi(form, employeeId)),
  });
  const data = await response.json();
  return mapEmployeeFromApi(data);
}

export async function deleteEmployee(employeeId) {
  await request(`${EMPLOYEES_ENDPOINT}/${employeeId}`, {
    method: "DELETE",
  });
}
