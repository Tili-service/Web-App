import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
    ACCESS_TOKEN_COOKIE,
    REFRESH_TOKEN_COOKIE,
    ACCOUNT_TOKEN_TTL,
    REFRESH_TOKEN_TTL,
    getJwtMaxAge,
    cookieOptions,
} from "@/lib/cookies";
import { TokensResponse } from "./services/auth.service";

type AccountCheckResult =
    | { status: "valid" }
    | { status: "unauthorized" }
    | { status: "unavailable" };

async function tryRefresh(request: NextRequest): Promise<{
    tokens: TokensResponse | null;
    unavailable: boolean;
}> {
    const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
    if (!refreshToken) {
        return { tokens: null, unavailable: false };
    }

    try {
        const res = await fetch(`${process.env.BACKEND_GO}/auth/refresh`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refresh_token: refreshToken }),
            cache: "no-store",
        });

        if (!res.ok) {
            if (res.status >= 500) {
                return { tokens: null, unavailable: true };
            }
            return { tokens: null, unavailable: false };
        }

        const data = (await res.json()) as TokensResponse;
        if (!data.accessToken) {
            return { tokens: null, unavailable: false };
        }

        return { tokens: data, unavailable: false };
    } catch {
        return { tokens: null, unavailable: true };
    }
}

async function checkAccount(token: string): Promise<AccountCheckResult> {
    try {
        const res = await fetch(`${process.env.BACKEND_GO}/account`, {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            cache: "no-store",
        });

        if (res.ok) {
            return { status: "valid" };
        }

        if (res.status === 401 || res.status === 403) {
            return { status: "unauthorized" };
        }

        if (res.status >= 500) {
            return { status: "unavailable" };
        }

        return { status: "unauthorized" };
    } catch {
        return { status: "unavailable" };
    }
}

function applyRefreshedCookies(response: NextResponse, refreshedTokens: TokensResponse | null) {
    if (!refreshedTokens) return;

    if (refreshedTokens.accessToken) {
        response.cookies.set(
            ACCESS_TOKEN_COOKIE,
            refreshedTokens.accessToken,
            cookieOptions(getJwtMaxAge(refreshedTokens.accessToken, ACCOUNT_TOKEN_TTL))
        );
    }

    if (refreshedTokens.refreshToken) {
        response.cookies.set(
            REFRESH_TOKEN_COOKIE,
            refreshedTokens.refreshToken,
            cookieOptions(getJwtMaxAge(refreshedTokens.refreshToken, REFRESH_TOKEN_TTL))
        );
    }
}

function clearAuthCookies(response: NextResponse) {
    response.cookies.delete(ACCESS_TOKEN_COOKIE);
    response.cookies.delete(REFRESH_TOKEN_COOKIE);
}

function serviceUnavailableResponse(request: NextRequest): NextResponse {
    const isApiRoute = request.nextUrl.pathname.startsWith("/api/");
    if (isApiRoute) {
        return NextResponse.json(
            { error: "Service temporairement indisponible." },
            { status: 503 }
        );
    }

    return new NextResponse("Service temporairement indisponible.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
}

export default async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;
    const isAuthRoute = pathname === "/login" || pathname === "/register"
        || pathname === "/reset-password" || pathname === "/forgot-password";

    let token = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
    let refreshedTokens: TokensResponse | null = null;

    if (!token) {
        const refreshAttempt = await tryRefresh(request);
        if (refreshAttempt.unavailable) {
            return serviceUnavailableResponse(request);
        }
        refreshedTokens = refreshAttempt.tokens;
        token = refreshedTokens?.accessToken;
    }

    if (isAuthRoute) {
        let isValid = false;

        if (token) {
            const check = await checkAccount(token);
            if (check.status === "unavailable") {
                const response = serviceUnavailableResponse(request);
                applyRefreshedCookies(response, refreshedTokens);
                return response;
            }
            isValid = check.status === "valid";
        }

        if (!isValid && !refreshedTokens) {
            const refreshAttempt = await tryRefresh(request);
            if (refreshAttempt.unavailable) {
                const response = serviceUnavailableResponse(request);
                applyRefreshedCookies(response, refreshedTokens);
                return response;
            }

            if (refreshAttempt.tokens?.accessToken) {
                refreshedTokens = refreshAttempt.tokens;
                token = refreshedTokens.accessToken;

                const recheck = await checkAccount(token);
                if (recheck.status === "unavailable") {
                    const response = serviceUnavailableResponse(request);
                    applyRefreshedCookies(response, refreshedTokens);
                    return response;
                }
                isValid = recheck.status === "valid";
            }
        }

        if (token && isValid) {
            const response = NextResponse.redirect(new URL("/admin", request.url));
            applyRefreshedCookies(response, refreshedTokens);
            return response;
        }

        const response = NextResponse.next();
        applyRefreshedCookies(response, refreshedTokens);
        if (!token && !refreshedTokens) {
            clearAuthCookies(response);
        }
        return response;
    }

    if (!token) {
        const response = NextResponse.redirect(new URL("/login", request.url));
        clearAuthCookies(response);
        return response;
    }

    let check = await checkAccount(token);

    if (check.status === "unavailable") {
        const response = serviceUnavailableResponse(request);
        applyRefreshedCookies(response, refreshedTokens);
        return response;
    }

    if (check.status === "unauthorized" && !refreshedTokens) {
        const refreshAttempt = await tryRefresh(request);
        if (refreshAttempt.unavailable) {
            const response = serviceUnavailableResponse(request);
            applyRefreshedCookies(response, refreshedTokens);
            return response;
        }
        if (refreshAttempt.tokens?.accessToken) {
            refreshedTokens = refreshAttempt.tokens;
            token = refreshedTokens.accessToken;
            check = await checkAccount(token);
            if (check.status === "unavailable") {
                const response = serviceUnavailableResponse(request);
                applyRefreshedCookies(response, refreshedTokens);
                return response;
            }
        }
    }

    if (check.status !== "valid") {
        const response = NextResponse.redirect(new URL("/login", request.url));
        clearAuthCookies(response);
        return response;
    }

    const response = NextResponse.next();
    applyRefreshedCookies(response, refreshedTokens);
    return response;
}

export const config = {
    matcher: [
        "/admin/:path*",
        "/api/protected/:path*",
        "/login",
        "/forgot-password",
        "/reset-password",
        "/register",
    ],
};