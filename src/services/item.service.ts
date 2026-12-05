"use server";

import { apiFetch, getProfileToken } from "@/lib/api";
import { round2 } from "@/lib/utils";
import type { Item } from "@/lib/types";

export async function getItems(storeId: string): Promise<Item[]> {
    const token = await getProfileToken(storeId);

    const data = await apiFetch<Item[]>("/item", {
        token,
        tokenType: "profile",
        cache: "no-store",
        errorMessage: "Impossible de récupérer les articles",
    });
    return Array.isArray(data) ? data : [];
}

export async function createItem(
    storeId: string,
    data: { name: string; price: number; tax: number; categorie_id: string }
): Promise<Item> {
    const token = await getProfileToken(storeId);
    if (!token) {
        throw new Error("Session boutique expirée. Reconnectez-vous avec votre PIN.");
    }

    const tax_amount = round2(data.price * data.tax);

    return apiFetch<Item>("/item", {
        token,
        tokenType: "profile",
        method: "POST",
        body: { ...data, tax_amount },
        errorMessage: "Impossible de créer l'article",
    });
}

export async function updateItem(
    itemId: string,
    storeId: string,
    data: { name?: string; price?: number; tax?: number; categorie_id?: string }
): Promise<Item> {
    const token = await getProfileToken(storeId);

    const body =
        data.price !== undefined && data.tax !== undefined
            ? { ...data, tax_amount: round2(data.price * data.tax) }
            : data;

    return apiFetch<Item>(`/item/${itemId}`, {
        token,
        tokenType: "profile",
        body,
        method: "PUT",
        errorMessage: "Impossible de modifier l'article",
    });
}

export async function deleteItem(itemId: string, storeId: string): Promise<void> {
    const token = await getProfileToken(storeId);

    await apiFetch<void>(`/item/${itemId}`, {
        token,
        tokenType: "profile",
        method: "DELETE",
        errorMessage: "Impossible de supprimer l'article",
    });
}
