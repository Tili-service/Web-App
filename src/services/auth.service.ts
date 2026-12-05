"use server";

import { apiFetch } from "@/lib/api";
import { clearAccessTokenCookie, clearRefreshTokenCookie, setProfileCookie, setAccessTokenCookie, setRefreshTokenCookie } from "@/lib/cookies";

export type TokensResponse = {
  accessToken: string;
  refreshToken: string;
};

export async function createAccount(data: { email: string; name: string; password: string }) {
    const jsonData = await apiFetch<TokensResponse>("/auth/register", {
        tokenType: "none",
        method: "POST",
        body: data,
        errorMessage: "Impossible de créer le compte",
    });

    await setAccessTokenCookie(jsonData.accessToken);
    await setRefreshTokenCookie(jsonData.refreshToken);

    return { success: true };
}

export async function loginAccount(data: { email: string; password: string }) {
    const jsonData = await apiFetch<TokensResponse>(
        "/auth/login",
        {
            tokenType: "none",
            method: "POST",
            body: data,
            errorMessage: "Échec de la connexion. Vérifiez vos identifiants.",
        }
    );
    
    await setAccessTokenCookie(jsonData.accessToken);
    await setRefreshTokenCookie(jsonData.refreshToken);

    return { success: true };
}

export async function logoutAccount() {
    await clearAccessTokenCookie();
    await clearRefreshTokenCookie();
}

export async function loginWithPin(storeId: string, pin: string) {
    const data = await apiFetch<{ token: string; profile: { level_access: number } }>(
        "/profile/login/pin",
        {
            tokenType: "none",
            method: "POST",
            body: { store_id: storeId, pin },
            errorMessage: "PIN invalide",
        }
    );

    if (data.profile.level_access > 2) {
        throw new Error("Droits administrateur requis pour accéder à cet espace.");
    }

    await setProfileCookie(storeId, data.token);
    return true;
}

export async function resetPasswordSendLink(data: {email: string}) {
    const trimedEmail = data.email.trim();

    await apiFetch<void>(
        "/account/forgot-password",
        {
            tokenType: "none",
            method: "POST",
            body: { email: trimedEmail },
            errorMessage: "Échec lors de l'envoi de l'email",
        }
    );
    return { success: true };
}

export async function checkPasswordResetToken(data: {token: string}) {
    await apiFetch<{message ?: string}>(
        "/account/token-password-check",
        {
            tokenType: "none",
            method: "POST",
            body: data,
            errorMessage: "Échec de la vérification de token",
        }
    );
}

export async function changePasswordWithToken(data: {token: string, password: string}) {
    await apiFetch<{message ?: string}>(
        "/account/reset-forgot-password",
        {
            tokenType: "none",
            method: "POST",
            body: data,
            errorMessage: "Échec de la modification du mot de passe",
        }
    );
}
