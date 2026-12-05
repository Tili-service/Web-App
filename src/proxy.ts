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

async function tryRefresh(request: NextRequest): Promise<TokensResponse | null> {
    const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
    if (!refreshToken) return null;

    try {
        const res = await fetch(`${process.env.BACKEND_GO}/auth/refresh`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refresh_token: refreshToken }),
            cache: "no-store",
        });

        if (!res.ok) return null;

        const data = (await res.json()) as TokensResponse;
        if (!data.accessToken) return null;
        return data;
    } catch {
        return null;
    }
}

async function checkAccount(token: string) {
    const res = await fetch(`${process.env.BACKEND_GO}/account`, {
        method: "GET",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
    });
    return res.ok;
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

export default async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;
    const isAuthRoute = pathname === "/login" || pathname === "/register";

    let token = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
    let refreshedTokens: TokensResponse | null = null;

    if (!token) {
        refreshedTokens = await tryRefresh(request);
        token = refreshedTokens?.accessToken;
    }

    // Cas 1 : l'utilisateur est sur /login ou /register
    if (isAuthRoute) {
        if (token && (await checkAccount(token))) {
            const response = NextResponse.redirect(new URL("/admin", request.url));
            applyRefreshedCookies(response, refreshedTokens);
            return response;
        }

        const response = NextResponse.next();
        applyRefreshedCookies(response, refreshedTokens);
        if (!token) {
            clearAuthCookies(response);
        }
        return response;
    }

    // Cas 2 : routes protégées
    if (!token) {
        const response = NextResponse.redirect(new URL("/login", request.url));
        clearAuthCookies(response);
        return response;
    }

    let isValid = await checkAccount(token);

    if (!isValid && !refreshedTokens) {
        refreshedTokens = await tryRefresh(request);
        if (refreshedTokens?.accessToken) {
            token = refreshedTokens.accessToken;
            isValid = await checkAccount(token);
        }
    }

    if (!isValid) {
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
        "/register",
    ],
};