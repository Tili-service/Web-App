import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/api", () => ({
    apiFetch: vi.fn(),
    getAccesstoken: vi.fn(),
}));

import { apiFetch, getAccesstoken } from "@/lib/api";
import { getShops } from "@/services/store.service";

const mockApiFetch = vi.mocked(apiFetch);
const mockGetAccesstoken = vi.mocked(getAccesstoken);

beforeEach(() => {
    vi.clearAllMocks();
    mockGetAccesstoken.mockResolvedValue("jwt");
});

describe("getShops", () => {
    it("throws when token missing", async () => {
        mockGetAccesstoken.mockResolvedValue(undefined);
        await expect(getShops()).rejects.toThrow("Session expirée");
        expect(mockApiFetch).not.toHaveBeenCalled();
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
