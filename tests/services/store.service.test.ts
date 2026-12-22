import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/api", () => ({
    apiFetch: vi.fn(),
    getAccessToken: vi.fn(),
}));

import { apiFetch, getAccessToken } from "@/lib/api";
import { getShops } from "@/services/store.service";

const mockApiFetch = vi.mocked(apiFetch);
const mockGetAccessToken = vi.mocked(getAccessToken);

beforeEach(() => {
    vi.clearAllMocks();
    mockGetAccessToken.mockResolvedValue("jwt");
});

describe("getShops", () => {
    it("throws when token missing", async () => {
        mockGetAccessToken.mockResolvedValue(undefined);
        mockApiFetch.mockRejectedValue(new Error("Session expirée. Reconnectez-vous."));
        await expect(getShops()).rejects.toThrow("Session expirée");
    });

    it("GETs /store/me with token", async () => {
        mockApiFetch.mockResolvedValue([{ store_id: 1 }]);
        await expect(getShops()).resolves.toEqual([{ store_id: 1 }]);
        expect(mockApiFetch).toHaveBeenCalledWith("/store/me", expect.objectContaining({ token: "jwt" }));
    });

    it("coerces non-array response to []", async () => {
        mockApiFetch.mockResolvedValue(null);
        await expect(getShops()).resolves.toEqual([]);
    });
});