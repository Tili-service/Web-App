"use server";

import { apiFetch, getAccessToken } from "@/lib/api";
import { clearAccessTokenCookie, clearRefreshTokenCookie } from "@/lib/cookies";
import type { Account } from "@/lib/types";

export async function getAccount(): Promise<Account> {
    const token = await getAccessToken();
    return apiFetch<Account>("/account", { 
        tokenType: "access",
        token, 
        errorMessage: "Impossible de récupérer le compte"
    });
}

export async function updateAccount(data: { name?: string; email?: string; }): Promise<Account> {
    const token = await getAccessToken();
    return apiFetch<Account>("/account", {
        tokenType: "access",
        method: "PUT",
        token,
        body: data,
        errorMessage: "Impossible de modifier le compte",
    });
}

export async function deleteAccount(): Promise<void> {
    const token = await getAccessToken();
    await apiFetch<void>("/account", {
        tokenType: "access",
        method: "DELETE",
        token,
        errorMessage: "Impossible de supprimer le compte",
    });

    await clearAccessTokenCookie();
    await clearRefreshTokenCookie();
}
