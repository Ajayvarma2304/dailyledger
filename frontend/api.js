// Small helper around fetch(): adds the base URL, the JWT, JSON handling and readable errors.

function getToken() {
  return localStorage.getItem("token");
}

function setToken(token) {
  localStorage.setItem("token", token);
}

function clearToken() {
  localStorage.removeItem("token");
}

function formatError(detail) {
  if (!detail) return "";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((d) => d.msg).join(", "); // FastAPI validation errors
  return JSON.stringify(detail);
}

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  let body = options.body;

  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  // Plain objects are sent as JSON; URLSearchParams (the login form) are sent as form data
  if (body && !(body instanceof URLSearchParams)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(API_URL + path, { ...options, headers, body });
  } catch {
    throw new Error("Can't reach the API. Is the backend running? (If it is, check the browser console for a CORS error.)");
  }

  // Token expired or invalid -> log out and go back to the login page
  if (response.status === 401 && token) {
    clearToken();
    window.location.href = "index.html";
    throw new Error("Session expired. Please log in again.");
  }

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(formatError(data.detail) || `Request failed (${response.status})`);
  }

  return response.status === 204 ? null : response.json();
}