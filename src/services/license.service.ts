"use server";

import { apiFetch, getAccessToken } from "@/lib/api";
import type { License } from "@/lib/types";

export async function getLicenses(): Promise<License[]> {
    const token = await getAccessToken();

    return apiFetch<License[]>("/licences", { 
        token,
        tokenType: "access",
        errorMessage: "Impossible de récupérer les licences"
    });
}

export async function handleRefundLicense(licenceId: string) {
    const token = await getAccessToken();

    try {
        await apiFetch<void>(`/licences/refund?licenceId=${encodeURIComponent(licenceId)}`, {
            token,
            tokenType: "access",
            method: "POST",
            errorMessage: "Impossible de rembourser la licence",
        });
    } catch (err) {
        console.error("Error refunding license:", err);
        throw err;
    }
}
