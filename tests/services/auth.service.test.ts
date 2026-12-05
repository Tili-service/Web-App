import { describe, it, expect, vi, beforeEach } from "vitest";

const { cookieStore } = vi.hoisted(() => ({
    cookieStore: { set: vi.fn(), delete: vi.fn(), get: vi.fn() },
}));

vi.mock("next/headers", () => ({
    cookies: vi.fn(async () => cookieStore),
}));

vi.mock("@/lib/api", () => ({
    apiFetch: vi.fn(),
}));

import { apiFetch } from "@/lib/api";
import { createAccount, loginAccount, logoutAccount, loginWithPin } from "@/services/auth.service";

const mockApiFetch = vi.mocked(apiFetch);

const jwtWithExp = (expInSeconds: number) => {
    const payload = Buffer.from(JSON.stringify({ exp: expInSeconds })).toString("base64url");
    return `header.${payload}.sig`;
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("createAccount", () => {
    it("POSTs /account and stores access and refresh token cookies", async () => {
        mockApiFetch.mockResolvedValue({
            accessToken: "acc-jwt",
            refreshToken: "ref-jwt",
        });

        await createAccount({ email: "a@b.c", name: "A", password: "p" });

        expect(mockApiFetch).toHaveBeenCalledWith(
            "/auth/register",
            expect.objectContaining({ method: "POST" })
        );
        expect(cookieStore.set).toHaveBeenCalledWith(
            "access_token",
            "acc-jwt",
            expect.objectContaining({ httpOnly: true, path: "/" })
        );
        expect(cookieStore.set).toHaveBeenCalledWith(
            "refresh_token",
            "ref-jwt",
            expect.objectContaining({ httpOnly: true, path: "/" })
        );
    });
});

describe("loginAccount", () => {
    it("stores access_token and refresh_token cookies (httpOnly, 24h fallback for opaque token)", async () => {
        mockApiFetch.mockResolvedValue({
            accessToken: "jwt",
            refreshToken: "refresh-jwt",
        });

        const res = await loginAccount({ email: "a@b.c", password: "p" });

        expect(res).toBeDefined();
        expect(mockApiFetch).toHaveBeenCalledWith(
            "/auth/login",
            expect.objectContaining({ method: "POST" })
        );
        expect(cookieStore.set).toHaveBeenCalledWith(
            "access_token",
            "jwt",
            expect.objectContaining({ httpOnly: true, maxAge: 60 * 60 * 24, path: "/" })
        );
        expect(cookieStore.set).toHaveBeenCalledWith(
            "refresh_token",
            "refresh-jwt",
            expect.objectContaining({ httpOnly: true, maxAge: 60 * 60 * 24 * 15, path: "/" })
        );
    });

    it("derives access_token cookie maxAge from the JWT exp claim", async () => {
        const token = jwtWithExp(Math.floor(Date.now() / 1000) + 600);
        mockApiFetch.mockResolvedValue({
            accessToken: token,
            refreshToken: "refresh-jwt",
        });

        await loginAccount({ email: "a@b.c", password: "p" });

        const accessCall = cookieStore.set.mock.calls.find(([name]) => name === "access_token");
        expect(accessCall).toBeDefined();
        const [, , opts] = accessCall!;
        expect(opts.maxAge).toBeGreaterThan(590);
        expect(opts.maxAge).toBeLessThanOrEqual(600);
    });
});

describe("logoutAccount", () => {
    it("deletes access_token and refresh_token cookies", async () => {
        await logoutAccount();
        expect(cookieStore.delete).toHaveBeenCalledWith("access_token");
        expect(cookieStore.delete).toHaveBeenCalledWith("refresh_token");
    });
});

describe("loginWithPin", () => {
    it("sets profile_token_{storeId} cookie (12h fallback for opaque token) for manager", async () => {
        mockApiFetch.mockResolvedValue({ token: "ptok", profile: { level_access: 1 } });
        await expect(loginWithPin(42, "1234")).resolves.toBe(true);
        expect(cookieStore.set).toHaveBeenCalledWith(
            "profile_token_42",
            "ptok",
            expect.objectContaining({ maxAge: 12 * 60 * 60 })
        );
    });

    it("rejects level_access > 2 and sets no cookie", async () => {
        mockApiFetch.mockResolvedValue({ token: "ptok", profile: { level_access: 3 } });
        await expect(loginWithPin(42, "1234")).rejects.toThrow(/administrateur/);
        expect(cookieStore.set).not.toHaveBeenCalled();
    });
});