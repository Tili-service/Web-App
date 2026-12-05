import { cookies } from "next/headers";

export const ACCESS_TOKEN_COOKIE = "access_token";
export const REFRESH_TOKEN_COOKIE = "refresh_token";
export const profileCookieName = (storeId: number | string) => `profile_token_${storeId}`;

export const ACCOUNT_TOKEN_TTL = 60 * 60 * 24;
export const REFRESH_TOKEN_TTL = 60 * Number(process.env.TTL_REFRESH_TOKEN || 21_600);
const PROFILE_TOKEN_TTL = 60 * 60 * 12;

export function getJwtMaxAge(token: string, fallbackSeconds: number): number {
  try {
    const [, payloadB64] = token.split(".");
    if (!payloadB64) return fallbackSeconds;

    const normalized = payloadB64.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
    const payload = JSON.parse(atob(padded)) as { exp?: number };

    if (typeof payload.exp !== "number") return fallbackSeconds;

    const remainingSeconds = Math.floor(payload.exp - Date.now() / 1000);
    return Math.max(0, remainingSeconds);
  } catch {
    return fallbackSeconds;
  }
}

export function cookieOptions(maxAge: number) {
    return {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax" as const,
        path: "/",
        maxAge,
    };
}


export async function setAccessTokenCookie(token: string): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.set(ACCESS_TOKEN_COOKIE, token, cookieOptions(getJwtMaxAge(token, ACCOUNT_TOKEN_TTL)));
}

export async function setRefreshTokenCookie(token: string): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.set(REFRESH_TOKEN_COOKIE, token, cookieOptions(getJwtMaxAge(token, REFRESH_TOKEN_TTL)));
}

export async function clearAccessTokenCookie(): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.delete(ACCESS_TOKEN_COOKIE);
}

export async function clearRefreshTokenCookie(): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.delete(REFRESH_TOKEN_COOKIE);
}

export async function getAccessToken(): Promise<string | undefined> {
    const cookieStore = await cookies();
    return cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;
}

export async function getRefreshToken(): Promise<string | undefined> {
    const cookieStore = await cookies();
    return cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;
}

export async function setProfileCookie(storeId: number | string, token: string): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.set(
        profileCookieName(storeId),
        token,
        cookieOptions(getJwtMaxAge(token, PROFILE_TOKEN_TTL))
    );
}

export async function clearProfileCookie(storeId: number | string): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.delete(profileCookieName(storeId));
}

export async function getProfileToken(storeId: number | string): Promise<string | undefined> {
    const cookieStore = await cookies();
    return cookieStore.get(profileCookieName(storeId))?.value;
}
