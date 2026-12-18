// api.js: one place that talks to the Express API.
// The login token is in an httpOnly cookie, so this code never sees it; the browser sends it.

export class ApiError extends Error {
  constructor(message, status, body = {}) {
    super(message);
    this.status = status;
    this.fields = body.fields ?? {};
    this.body = body;
  }
}

let onUnauthorized = () => {};
/** The auth context registers a handler so an expired session sends the user to login. */
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

export async function api(path, { method = "GET", body, signal } = {}) {
  const options = { method, credentials: "same-origin", headers: { Accept: "application/json" }, signal };
  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`/api${path}`, options);
  } catch (err) {
    if (err.name === "AbortError") throw err;
    throw new ApiError("Could not reach the server. Check that the API is running, then try again.", 0);
  }

  if (response.status === 204) return { ok: true, data: null };

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    // not JSON (for example a proxy error page)
  }

  if (!response.ok || !payload?.ok) {
    if (response.status === 401 && !path.startsWith("/auth/")) onUnauthorized();
    throw new ApiError(payload?.error || `The server answered with an error (${response.status}).`, response.status, payload ?? {});
  }
  return payload;
}

/** Build "?a=1&b=2" from an object, leaving out empty values. */
export function toQuery(params) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== "" && value !== "all" && value !== false && value !== undefined && value !== null) {
      search.set(key, String(value));
    }
  });
  const text = search.toString();
  return text ? `?${text}` : "";
}
