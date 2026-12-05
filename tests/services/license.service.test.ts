import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/api", () => ({
    apiFetch: vi.fn(),
    getAccessToken: vi.fn(),
}));

import { apiFetch, getAccessToken } from "@/lib/api";
import { getLicenses, handleRefundLicense } from "@/services/license.service";

const mockApiFetch = vi.mocked(apiFetch);
const mockGetAccessToken = vi.mocked(getAccessToken);

beforeEach(() => {
    vi.clearAllMocks();
    mockGetAccessToken.mockResolvedValue("jwt");
});

describe("license.service auth guard", () => {
    it("throws when token missing", async () => {
        mockGetAccessToken.mockResolvedValue(undefined);
        mockApiFetch.mockRejectedValue(new Error("Session expirée. Reconnectez-vous."));

        await expect(getLicenses()).rejects.toThrow("Session expirée");
        await expect(handleRefundLicense("lic 1")).rejects.toThrow("Session expirée");
    });
});

describe("getLicenses", () => {
    it("GETs /licences", async () => {
        mockApiFetch.mockResolvedValue([]);
        await getLicenses();
        expect(mockApiFetch).toHaveBeenCalledWith("/licences", expect.objectContaining({ token: "jwt" }));
    });
});

describe("handleRefundLicense", () => {
    it("URL-encodes the licence id in the refund query", async () => {
        mockApiFetch.mockResolvedValue(undefined);
        await handleRefundLicense("lic/1 a");
        expect(mockApiFetch).toHaveBeenCalledWith(
            "/licences/refund?licenceId=lic%2F1%20a",
            expect.objectContaining({ method: "POST" })
        );
    });

    it("re-throws backend errors", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        mockApiFetch.mockRejectedValue(new Error("refund failed"));
        await expect(handleRefundLicense("lic1")).rejects.toThrow("refund failed");
    });
});