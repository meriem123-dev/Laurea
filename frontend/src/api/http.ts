import axios from "axios";
import { serverWaking } from "./server-status";

declare module "axios" {
  interface InternalAxiosRequestConfig {
    _wakeTimer?: number;
    _slow?: boolean;
  }
}

let accessToken: string | null = null;
export const setAccessToken = (t: string | null) => {
  accessToken = t;
};

let refreshing: Promise<string> | null = null;
const refreshClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
});

export function refreshAccessToken() {
  refreshing ??= refreshClient
    .post("api/auth/refresh")
    .then((r) => r.data.accessToken as string)
    .catch((e) => {
      localStorage.setItem(
        "dbg_refresh",
        JSON.stringify({
          status: e.response?.status ?? null,
          message: e.message,
          at: new Date().toISOString(),
        }),
      );
      throw e;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
});

const SLOW_AFTER_MS = 4000;
let slowCount = 0;

function endTracking(config?: { _wakeTimer?: number; _slow?: boolean }) {
  if (!config) return;
  clearTimeout(config._wakeTimer);
  if (config._slow) {
    config._slow = false;
    slowCount--;
    if (slowCount <= 0) {
      slowCount = 0;
      serverWaking.value = false;
    }
  }
}

http.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;

  config._wakeTimer = window.setTimeout(() => {
    config._slow = true;
    slowCount++;
    serverWaking.value = true;
  }, SLOW_AFTER_MS);

  return config;
});

http.interceptors.response.use(
  (r) => { endTracking(r.config); return r; },
  async (err) => {
    endTracking(err.config);
    const original = err.config;

    const skipRefresh = /\/auth\/(login|refresh|logout|reset-password)/.test(original?.url ?? "");

    if (err.response?.status === 401 && !skipRefresh && !original._retry) {
      original._retry = true;
      try {
        const token = await refreshAccessToken();
        setAccessToken(token);
        original.headers.Authorization = `Bearer ${token}`;
        return http(original);
      } catch {
        setAccessToken(null);
        localStorage.removeItem("user");
        if (!window.location.pathname.startsWith("/login")) {
          window.location.href = "/login?expired=1";
        }
      }
    }
    return Promise.reject(err);
  },
);
