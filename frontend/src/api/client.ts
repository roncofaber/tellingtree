import { API_PREFIX } from "@/lib/constants";
import type { ApiError } from "@/types/api";

let accessToken: string | null = null;
let onAuthFailure: (() => void) | null = null;

export function setTokens(access: string) {
  accessToken = access;
}

export function clearTokens() {
  accessToken = null;
}

export function getAccessToken() {
  return accessToken;
}

export function setOnAuthFailure(cb: () => void) {
  onAuthFailure = cb;
}

export class ApiRequestError extends Error {
  status: number;
  detail: string;
  /** Raw structured payload from the server (FastAPI sometimes returns dicts). */
  payload: unknown;

  constructor(status: number, detail: string, payload?: unknown) {
    super(detail);
    this.status = status;
    this.detail = detail;
    this.payload = payload;
  }
}

type RefreshResult = "ok" | "expired" | "unavailable";

async function doRefresh(): Promise<RefreshResult> {
  try {
    // No body needed — the HttpOnly cookie is sent automatically by the browser
    const resp = await fetch(`${API_PREFIX}/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
    if (resp.ok) {
      accessToken = (await resp.json()).access_token;
      return "ok";
    }
    return resp.status === 401 || resp.status === 403 ? "expired" : "unavailable";
  } catch {
    return "unavailable";
  }
}

let pendingRefresh: Promise<RefreshResult> | null = null;

/** Refresh tokens are single-use, so concurrent callers (and other tabs) must not refresh in parallel. */
export function refreshAccessToken(): Promise<RefreshResult> {
  pendingRefresh ??= (
    navigator.locks
      ? navigator.locks.request("tellingtree:refresh", doRefresh)
      : doRefresh()
  ).finally(() => { pendingRefresh = null; });
  return pendingRefresh;
}

/** fetch() against the API with the access token, refreshing it once if it has expired. */
export async function authFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const send = (token: string | null) => fetch(`${API_PREFIX}${path}`, {
    ...options,
    headers: {
      ...(options.headers as Record<string, string>),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    credentials: "include",
  });

  const usedToken = accessToken;
  const resp = await send(usedToken);
  if (resp.status !== 401 || !usedToken) return resp;

  // Another request may have refreshed the token while this one was in flight
  if (accessToken && accessToken !== usedToken) return send(accessToken);

  const result = await refreshAccessToken();
  if (result === "ok") return send(accessToken);
  if (result === "unavailable") throw new ApiRequestError(503, "Server unavailable, please try again");
  onAuthFailure?.();
  throw new ApiRequestError(401, "Session expired");
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (
    !(options.body instanceof FormData) &&
    !headers["Content-Type"]
  ) {
    headers["Content-Type"] = "application/json";
  }

  const resp = await authFetch(path, { ...options, headers });

  if (resp.status === 204) {
    return undefined as T;
  }

  if (!resp.ok) {
    let detail = "Request failed";
    let payload: unknown = undefined;
    try {
      const err: ApiError = await resp.json();
      payload = err.detail;
      // FastAPI's detail can be a string or a structured dict (we use {code, message} for some errors)
      if (typeof err.detail === "string") {
        detail = err.detail;
      } else if (Array.isArray(err.detail)) {
        detail = err.detail.map((e) => e.msg.replace(/^Value error, /, "")).join("; ") || detail;
      } else if (err.detail && typeof err.detail === "object" && "message" in err.detail) {
        detail = String((err.detail as { message: unknown }).message);
      }
    } catch {
      // ignore parse error
    }
    throw new ApiRequestError(resp.status, detail, payload);
  }

  return resp.json();
}

export const apiClient = {
  get: <T>(path: string, params?: Record<string, string>) => {
    const url = params
      ? `${path}?${new URLSearchParams(params).toString()}`
      : path;
    return request<T>(url);
  },

  post: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: "POST",
      body: body ? JSON.stringify(body) : undefined,
    }),

  put: <T>(path: string, body: unknown) =>
    request<T>(path, {
      method: "PUT",
      body: JSON.stringify(body),
    }),

  patch: <T>(path: string, body: unknown) =>
    request<T>(path, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  delete: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: "DELETE",
      body: body ? JSON.stringify(body) : undefined,
    }),

  upload: <T>(path: string, formData: FormData) =>
    request<T>(path, {
      method: "POST",
      body: formData,
    }),
};
