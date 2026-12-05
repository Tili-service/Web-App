"use server";

import { apiFetch, getAccessToken } from "@/lib/api";
import type { Shop } from "@/lib/types";

export async function getShops(): Promise<Shop[]> {
    const token = await getAccessToken();

    const data = await apiFetch<Shop[]>("/store/me", {
        token,
        tokenType: "access",
        errorMessage: "Impossible de récupérer les boutiques"
    });
    return Array.isArray(data) ? data : [];
}
