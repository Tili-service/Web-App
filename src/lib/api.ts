export { getAccessToken, getProfileToken } from "@/lib/cookies";

import {
  clearAccessTokenCookie,
  clearRefreshTokenCookie,
  getAccessToken,
  getRefreshToken,
  setAccessTokenCookie,
  setRefreshTokenCookie,
} from "@/lib/cookies";
import { TokensResponse } from "@/services/auth.service";

type TokenType = "access" | "profile" | "none";

export type RefreshedSessionTokens = {
  accessToken: string;
  refreshToken?: string;
};

type ApiFetchOptions = {
  method?: string;
  token?: string;
  refreshToken?: string;
  sessionKey?: string;
  body?: unknown;
  errorMessage?: string;
  cache?: RequestCache;
  redirect?: RequestRedirect;
  rawResponse?: boolean;
  tokenType?: TokenType;
  retryOnUnauthorized?: boolean;
  _isRetry?: boolean;
  onTokensRefreshed?: (tokens: RefreshedSessionTokens) => void | Promise<void>;
  onSessionCleared?: () => void | Promise<void>;
};

const inflightRefreshes = new Map<string, Promise<RefreshedSessionTokens | null>>();

function getRefreshLockKey(refreshToken: string, sessionKey?: string): string {
  return sessionKey ? `${sessionKey}:${refreshToken}` : refreshToken;
}

async function performRefresh(refreshToken: string): Promise<RefreshedSessionTokens | null> {
  try {
    const res = await fetch(`${process.env.BACKEND_GO}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: "no-store",
    });

    if (!res.ok) {
      return null;
    }

    const data = (await res.json()) as TokensResponse;
    if (!data?.accessToken) {
      return null;
    }

    return {
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    };
  } catch {
    return null;
  }
}

export async function refreshAccessTokenForSession(options?: {
  refreshToken?: string;
  sessionKey?: string;
  applyCookies?: boolean;
  onTokensRefreshed?: (tokens: RefreshedSessionTokens) => void | Promise<void>;
  onSessionCleared?: () => void | Promise<void>;
}): Promise<RefreshedSessionTokens | null> {
  const {
    refreshToken: providedRefreshToken,
    sessionKey,
    applyCookies = true,
    onTokensRefreshed,
    onSessionCleared,
  } = options ?? {};

  const refreshToken = providedRefreshToken ?? (await getRefreshToken());
  if (!refreshToken) {
    return null;
  }

  const lockKey = getRefreshLockKey(refreshToken, sessionKey);
  let promise = inflightRefreshes.get(lockKey);

  if (!promise) {
    promise = performRefresh(refreshToken).finally(() => {
      inflightRefreshes.delete(lockKey);
    });
    inflightRefreshes.set(lockKey, promise);
  }

  const result = await promise;

  if (!result) {
    if (applyCookies) {
      try {
        await clearAccessTokenCookie();
        await clearRefreshTokenCookie();
      } catch {
      }
    }
    await onSessionCleared?.();
    return null;
  }

  if (applyCookies) {
    try {
      await setAccessTokenCookie(result.accessToken);
      if (result.refreshToken) {
        await setRefreshTokenCookie(result.refreshToken);
      }
    } catch {
    }
  }

  await onTokensRefreshed?.(result);
  return result;
}

export async function apiFetch<T>(path: string, opts: ApiFetchOptions = {}): Promise<T> {
  const {
    method = "GET",
    token,
    refreshToken,
    sessionKey,
    body,
    errorMessage = "Request failed",
    cache,
    tokenType = "access",
    redirect = "follow",
    rawResponse = false,
    retryOnUnauthorized = true,
    _isRetry = false,
    onTokensRefreshed,
    onSessionCleared,
  } = opts;

  let activeToken = token;

  if (tokenType === "access" && !_isRetry) {
    if (!activeToken) {
      activeToken = (await getAccessToken()) ?? undefined;
    }

    if (!activeToken) {
      const refreshed = await refreshAccessTokenForSession({
        refreshToken,
        sessionKey,
        onTokensRefreshed,
        onSessionCleared,
      });
      if (!refreshed) {
        throw new Error("Session expirée. Reconnectez-vous.");
      }
      activeToken = refreshed.accessToken;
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
    const refreshed = await refreshAccessTokenForSession({
      refreshToken,
      sessionKey,
      onTokensRefreshed,
      onSessionCleared,
    });
    if (refreshed) {
      return apiFetch<T>(path, {
        ...opts,
        token: refreshed.accessToken,
        refreshToken: refreshed.refreshToken ?? refreshToken,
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