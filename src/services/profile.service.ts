"use server";

import { apiFetch, getProfileToken } from "@/lib/api";
import type { Profile, ProfileWithPin } from "@/lib/types";

export async function getProfiles(storeId: string): Promise<Profile[]> {
    const token = await getProfileToken(storeId);

    return apiFetch<Profile[]>(`/profile/allProfilesByStoreId/${storeId}`, {
        token,
        tokenType: "profile",
        errorMessage: "Impossible de récupérer les profils",
    });
}

export async function createProfile(
    storeId: string,
    data: { name: string; level_access: number }
): Promise<ProfileWithPin> {
    const token = await getProfileToken(storeId);

    return apiFetch<ProfileWithPin>("/profile", {
        token,
        tokenType: "profile",
        body: data,
        method: "POST",
        errorMessage: "Impossible de créer le profil",
    });
}

export async function updateProfile(
    profileId: string,
    storeId: string,
    data: { name?: string; pin?: string; level_access?: number; is_active?: boolean }
): Promise<Profile> {
    const token = await getProfileToken(storeId);

    return apiFetch<Profile>(`/profile/updateProfile/${profileId}/${storeId}`, {
        token,
        tokenType: "profile",
        method: "PUT",
        body: data,
        errorMessage: "Impossible de modifier le profil",
    });
}

export async function deleteProfile(profileId: string, storeId: string): Promise<void> {
    const token = await getProfileToken(storeId);

    await apiFetch<void>(`/profile/${profileId}`, {
        token,
        tokenType: "profile",        
        method: "DELETE",
        errorMessage: "Impossible de supprimer le profil",
    });
}
