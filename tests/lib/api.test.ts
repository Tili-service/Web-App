import { describe, it, expect, vi, beforeEach } from "vitest";
import { apiFetch } from "@/lib/api";
import { getRefreshToken } from "@/lib/cookies";

vi.mock("@/lib/cookies", () => ({
    getAccessToken: vi.fn(),
    getProfileToken: vi.fn(),
    getRefreshToken: vi.fn(),
    setAccessTokenCookie: vi.fn(),
    setRefreshTokenCookie: vi.fn(),
    clearAccessTokenCookie: vi.fn(),
    clearRefreshTokenCookie: vi.fn(),
}));

const mockFetch = vi.fn();
const mockGetRefreshToken = vi.mocked(getRefreshToken);

function jsonResponse(body: unknown, ok = true, status = 200) {
    return {
        ok,
        status,
        json: async () => body,
        text: async () => JSON.stringify(body),
    } as Response;
}

beforeEach(() => {
    process.env.BACKEND_GO = "http://backend.test";
    vi.stubGlobal("fetch", mockFetch);
    mockFetch.mockReset();
    mockGetRefreshToken.mockReset();

    // Refresh token présent par défaut pour les appels sans `token` explicite
    mockGetRefreshToken.mockResolvedValue("ref123");
    mockFetch.mockImplementation(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/auth/refresh")) {
            return jsonResponse({
                accessToken: "fresh-access-token",
                refreshToken: "fresh-refresh-token",
            });
        }
        return jsonResponse({ ok: 1 });
    });
});

describe("apiFetch", () => {
    it("prefixes BACKEND_GO and defaults to GET without body", async () => {
        mockFetch.mockImplementation(async (input: RequestInfo | URL) => {
            if (String(input).endsWith("/auth/refresh")) {
                return jsonResponse({ accessToken: "fresh-access-token" });
            }
            return jsonResponse({ ok: 1 });
        });

        await apiFetch("/item");

        expect(mockFetch).toHaveBeenLastCalledWith(
            "http://backend.test/item",
            expect.objectContaining({ method: "GET" })
        );
        const lastCallIdx = mockFetch.mock.calls.length - 1;
        const init = mockFetch.mock.calls[lastCallIdx][1];
        expect(init.body).toBeUndefined();
        expect(init.headers["Content-Type"]).toBeUndefined();
    });

    it("attaches bearer token and JSON body", async () => {
        mockFetch.mockResolvedValueOnce(jsonResponse({ id: 1 }));

        await apiFetch("/item", {
            method: "POST",
            token: "tok123",
            body: { name: "Coffee" },
        });

        const init = mockFetch.mock.calls[0][1];
        expect(init.headers["Authorization"]).toBe("Bearer tok123");
        expect(init.headers["Content-Type"]).toBe("application/json");
        expect(init.body).toBe(JSON.stringify({ name: "Coffee" }));
    });

    it("forwards the cache option to fetch", async () => {
        await apiFetch("/item", { cache: "no-store" });
        const lastCallIdx = mockFetch.mock.calls.length - 1;
        expect(mockFetch.mock.calls[lastCallIdx][1].cache).toBe("no-store");
    });

    it("parses and returns JSON on success", async () => {
        mockFetch.mockImplementation(async (input: RequestInfo | URL) => {
            if (String(input).endsWith("/auth/refresh")) {
                return jsonResponse({ accessToken: "fresh-access-token" });
            }
            return jsonResponse({ name: "Tea" });
        });

        const data = await apiFetch<{ name: string }>("/item/1");
        expect(data).toEqual({ name: "Tea" });
    });

    it("returns undefined on empty body", async () => {
        mockFetch.mockImplementation(async (input: RequestInfo | URL) => {
            if (String(input).endsWith("/auth/refresh")) {
                return jsonResponse({ accessToken: "fresh-access-token" });
            }
            return {
                ok: true,
                status: 204,
                text: async () => "",
            } as Response;
        });

        const data = await apiFetch<void>("/item/1", { method: "DELETE" });
        expect(data).toBeUndefined();
    });

    it("throws backend error message when present", async () => {
        mockFetch.mockImplementation(async (input: RequestInfo | URL) => {
            if (String(input).endsWith("/auth/refresh")) {
                return jsonResponse({ accessToken: "fresh-access-token" });
            }
            return jsonResponse({ error: "nope" }, false, 400);
        });

        await expect(apiFetch("/item")).rejects.toThrow("nope");
    });

    it("falls back to errorMessage when body has no error field", async () => {
        mockFetch.mockImplementation(async (input: RequestInfo | URL) => {
            if (String(input).endsWith("/auth/refresh")) {
                return jsonResponse({ accessToken: "fresh-access-token" });
            }
            return jsonResponse({}, false, 500);
        });

        await expect(
            apiFetch("/item", { errorMessage: "boom" })
        ).rejects.toThrow("boom");
    });
});