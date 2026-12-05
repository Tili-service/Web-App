export { getAccessToken, getProfileToken } from "@/lib/cookies";

import {
  clearAccessTokenCookie,
  clearRefreshTokenCookie,
  getRefreshToken,
  setAccessTokenCookie,
  setRefreshTokenCookie,
} from "@/lib/cookies";
import { TokensResponse } from "@/services/auth.service";

type TokenType = "access" | "profile" | "none";

type ApiFetchOptions = {
  method?: string;
  token?: string;
  body?: unknown;
  errorMessage?: string;
  cache?: RequestCache;
  redirect?: RequestRedirect;
  rawResponse?: boolean;
  tokenType?: TokenType;
  retryOnUnauthorized?: boolean;
  _isRetry?: boolean;
};

let activeRefreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (activeRefreshPromise) return activeRefreshPromise;

  activeRefreshPromise = (async () => {
    const refreshToken = await getRefreshToken();
    if (!refreshToken) return null;

    try {
      const res = await fetch(`${process.env.BACKEND_GO}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
        cache: "no-store",
      });

      if (!res.ok) {
        console.log("Je clear tout la c'est le bazzard")

        await clearAccessTokenCookie();
        await clearRefreshTokenCookie();
        return null;
      }

      const data = (await res.json()) as TokensResponse;

      await setAccessTokenCookie(data.accessToken);
      if (data.refreshToken) {
        await setRefreshTokenCookie(data.refreshToken);
      }

      return data.accessToken;
    } catch {
      return null;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

export async function apiFetch<T>(path: string, opts: ApiFetchOptions = {}): Promise<T> {
  const {
    method = "GET",
    token,
    body,
    errorMessage = "Request failed",
    cache,
    tokenType = "access",
    redirect = "follow",
    rawResponse = false,
    retryOnUnauthorized = true,
    _isRetry = false,
  } = opts;

  let activeToken = token;

  if (tokenType === "access" && !_isRetry) {
    if (!activeToken) {
      const refreshed = await refreshAccessToken();
      if (!refreshed) {
        throw new Error("Session expirée. Reconnectez-vous.");
      }
      activeToken = refreshed;
    }
  }

  if (tokenType === "profile" && !activeToken) {
    throw new Error("Session boutique expirée. Reconnectez-vous avec votre PIN.");
  }

  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (activeToken) headers["Authorization"] = `Bearer ${activeToken}`;

  const res = await fetch(`${process.env.BACKEND_GO}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    ...(cache ? { cache } : {}),
    ...(redirect ? { redirect } : {}),
  });

  if (
    tokenType === "access" &&
    res.status === 401 &&
    retryOnUnauthorized &&
    !_isRetry &&
    path !== "/auth/refresh"
  ) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      return apiFetch<T>(path, {
        ...opts,
        token: newToken,
        _isRetry: true,
      });
    }
  }

  if (rawResponse) {
    return res as unknown as T;
  }

  if (!res.ok) {
    if (tokenType === "profile" && res.status === 401) {
      throw new Error("Session boutique expirée. Reconnectez-vous avec votre PIN.");
    }
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || errorMessage);
  }

  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}