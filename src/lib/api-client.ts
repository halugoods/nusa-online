"use client";

export const WORKER_URL = (
  process.env.NEXT_PUBLIC_API_BASE ||
  "https://nusa-cloud.halugoods-indonesia.workers.dev"
).replace(/\/+$/, "");

const ADMIN_KEY_STORAGE = "nusa_admin_key";
let _memAdminKey: string | null = null;

export function getAdminKey(): string | null {
  if (typeof window !== "undefined") {
    return localStorage.getItem(ADMIN_KEY_STORAGE);
  }
  return _memAdminKey;
}

export function setAdminKey(key: string): void {
  _memAdminKey = key;
  if (typeof window !== "undefined") {
    localStorage.setItem(ADMIN_KEY_STORAGE, key);
  }
}

export function clearAdminKey(): void {
  _memAdminKey = null;
  if (typeof window !== "undefined") {
    localStorage.removeItem(ADMIN_KEY_STORAGE);
  }
}

export function isAdminAuthenticated(): boolean {
  const k = getAdminKey();
  return k !== null && k.trim().length > 0;
}

export async function workerFetch<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const url = path.startsWith("http")
    ? path
    : `${WORKER_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    // Non-JSON response
  }
  if (!res.ok) {
    throw new Error(data?.error || data?.message || `HTTP ${res.status}`);
  }
  return data as T;
}

export async function adminFetch<T = any>(
  path: string,
  body?: Record<string, unknown>,
  method: "POST" | "GET" = "POST",
): Promise<T> {
  const adminKey = getAdminKey();
  if (!adminKey) throw new Error("Sesi admin belum aktif");

  const url = path.startsWith("http")
    ? path
    : `${WORKER_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const res = await fetch(url, {
    method,
    headers: {
      "Content-Type": "application/json",
      "x-admin-key": adminKey,
    },
    ...(method === "POST" ? { body: JSON.stringify(body ?? {}) } : {}),
  });

  if (res.status === 401 || res.status === 403) {
    clearAdminKey();
    throw new Error("Sesi admin kedaluwarsa. Silakan login ulang.");
  }

  let data: any = null;
  try {
    data = await res.json();
  } catch {
    // ignore
  }
  if (!res.ok) {
    throw new Error(data?.error || data?.message || `HTTP ${res.status}`);
  }
  return data as T;
}
