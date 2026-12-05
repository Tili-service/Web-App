import { describe, it, expect, vi, beforeEach } from "vitest";

const { cookieStore } = vi.hoisted(() => ({
    cookieStore: { set: vi.fn(), delete: vi.fn(), get: vi.fn() },
}));

vi.mock("next/headers", () => ({
    cookies: vi.fn(async () => cookieStore),
}));

vi.mock("@/lib/api", () => ({
    apiFetch: vi.fn(),
    getAccessToken: vi.fn(),
}));

import { apiFetch, getAccessToken } from "@/lib/api";
import { getAccount, updateAccount, deleteAccount } from "@/services/account.service";

const mockApiFetch = vi.mocked(apiFetch);
const mockGetAccessToken = vi.mocked(getAccessToken);

beforeEach(() => {
    vi.clearAllMocks();
    mockGetAccessToken.mockResolvedValue("jwt");
});

describe("account.service auth guard", () => {
    it("throws when not authenticated", async () => {
        mockGetAccessToken.mockResolvedValue(undefined);
        mockApiFetch.mockRejectedValue(new Error("Session expirée. Reconnectez-vous."));

        await expect(getAccount()).rejects.toThrow("Session expirée");
        await expect(updateAccount({ name: "X" })).rejects.toThrow("Session expirée");
        await expect(deleteAccount()).rejects.toThrow("Session expirée");
    });
});

describe("getAccount", () => {
    it("GETs /account with token", async () => {
        mockApiFetch.mockResolvedValue({ name: "A", email: "a@b.c" });
        await expect(getAccount()).resolves.toEqual({ name: "A", email: "a@b.c" });
        expect(mockApiFetch).toHaveBeenCalledWith("/account", expect.objectContaining({ token: "jwt" }));
    });
});

describe("updateAccount", () => {
    it("PUTs /account with partial body", async () => {
        mockApiFetch.mockResolvedValue({ name: "B", email: "a@b.c" });
        await updateAccount({ name: "B" });
        expect(mockApiFetch).toHaveBeenCalledWith(
            "/account",
            expect.objectContaining({ method: "PUT", body: { name: "B" } })
        );
    });
});

describe("deleteAccount", () => {
    it("DELETEs /account then clears auth cookie", async () => {
        mockApiFetch.mockResolvedValue(undefined);
        await deleteAccount();
        expect(mockApiFetch).toHaveBeenCalledWith("/account", expect.objectContaining({ method: "DELETE" }));
        expect(cookieStore.delete).toHaveBeenCalledWith("access_token");
        expect(cookieStore.delete).toHaveBeenCalledWith("refresh_token");
    });
});