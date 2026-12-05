"use server";

import { apiFetch, getProfileToken } from "@/lib/api";
import type { Catalog } from "@/lib/types";

export async function getCatalogs(storeId: string): Promise<Catalog[]> {
    const token = await getProfileToken(storeId);

    const data = await apiFetch<Catalog[]>(`/catalog/store/${storeId}`, {
        token,
        tokenType: "profile",
        cache: "no-store",
        errorMessage: "Impossible de récupérer les catalogues",
    });
    return Array.isArray(data) ? data : [];
}

export async function createCatalog(
    storeId: string,
    data: { name: string; description?: string }
): Promise<Catalog> {
    const token = await getProfileToken(storeId);

    return apiFetch<Catalog>(`/catalog/store/${storeId}`, {
        token,
        tokenType: "profile",
        method: "POST",
        body: data,
        errorMessage: "Impossible de créer le catalogue",
    });
}

export async function updateCatalog(
    catalogId: string,
    storeId: string,
    data: { name?: string; description?: string }
): Promise<Catalog> {
    const token = await getProfileToken(storeId);

    return apiFetch<Catalog>(`/catalog/store/${storeId}/${catalogId}`, {
        token,
        tokenType: "profile",
        method: "PUT",
        body: data,
        errorMessage: "Impossible de modifier le catalogue",
    });
}

export async function deleteCatalog(catalogId: string, storeId: string): Promise<void> {
    const token = await getProfileToken(storeId);

    await apiFetch<void>(`/catalog/store/${storeId}/${catalogId}`, {
        token,
        tokenType: "profile",
        method: "DELETE",
        errorMessage: "Impossible de supprimer le catalogue",
    });
}
