"use server";

import { apiFetch, getProfileToken } from "@/lib/api";
import type { Categorie } from "@/lib/types";

export async function getCategories(storeId: string, catalogId: string): Promise<Categorie[]> {
    const token = await getProfileToken(storeId);

    const data = await apiFetch<Categorie[]>(`/categorie/catalog/${catalogId}`, {
        token,
        tokenType: "profile",
        cache: "no-store",
        errorMessage: "Impossible de récupérer les catégories",
    });
    return Array.isArray(data) ? data : [];
}

export async function createCategorie(
    storeId: string,
    catalogId: string,
    data: { type: string }
): Promise<Categorie> {
    const token = await getProfileToken(storeId);

    return apiFetch<Categorie>(`/categorie/catalog/${catalogId}`, {
        token,
        tokenType: "profile",
        method: "POST",
        body: data,
        errorMessage: "Impossible de créer la catégorie",
    });
}

export async function updateCategorie(
    categorieId: string,
    storeId: string,
    catalogId: string,
    data: { type: string }
): Promise<Categorie> {
    const token = await getProfileToken(storeId);


    return apiFetch<Categorie>(`/categorie/catalog/${catalogId}/${categorieId}`, {
        token,
        tokenType: "profile",
        method: "PUT",
        body: data,
        errorMessage: "Impossible de modifier la catégorie",
    });
}

export async function deleteCategorie(
    categorieId: string,
    storeId: string,
    catalogId: string
): Promise<void> {
    const token = await getProfileToken(storeId);

    await apiFetch<void>(`/categorie/catalog/${catalogId}/${categorieId}`, {
        token,
        tokenType: "profile",        
        method: "DELETE",
        errorMessage: "Impossible de supprimer la catégorie",
    });
}
