import { NextRequest, NextResponse } from "next/server";
import { getAccessToken } from "@/lib/cookies";
import { apiFetch } from "@/lib/api";

function getAppUrl(request: NextRequest) {
    return process.env.NEXT_PUBLIC_APP_URL ?? request.nextUrl.origin;
}

async function userAlreadyHasShop(token?: string): Promise<boolean> {
    try {
        const account = await apiFetch<{
            has_shop?: boolean;
            store?: unknown;
            stores?: unknown[];
        }>("/account", {
            method: "GET",
            token,
            tokenType: "access",
            cache: "no-store",
            errorMessage: "Failed to fetch account",
        });

        return Boolean(
            account.has_shop ||
            account.store ||
            (Array.isArray(account.stores) && account.stores.length > 0)
        );
    } catch {
        return false;
    }
}

export async function POST(request: NextRequest) {
    const appUrl = getAppUrl(request);

    try {
        const formData = await request.formData();
        const shopNameEntry = formData.get("shopName");
        const vatNumberEntry = formData.get("vatNumber");
        const siretEntry = formData.get("siret");
        const licenseIDEntry = formData.get("licenseID");
        const token = await getAccessToken();

        if (
            !shopNameEntry || typeof shopNameEntry !== "string" ||
            !vatNumberEntry || typeof vatNumberEntry !== "string" ||
            !siretEntry || typeof siretEntry !== "string" ||
            !licenseIDEntry || typeof licenseIDEntry !== "string"
        ) {
            throw new Error("Missing required parameters");
        }

        if (await userAlreadyHasShop(token)) {
            return NextResponse.redirect(`${appUrl}/admin/licenses?error=shop_already_exists`, 303);
        }

        const session = await apiFetch<unknown>("/store", {
            method: "POST",
            token,
            tokenType: "access",
            cache: "no-store",
            errorMessage: "Failed to create a shop",
            body: {
                licence_id: licenseIDEntry,
                name: shopNameEntry,
                numero_tva: vatNumberEntry,
                siret: siretEntry,
            },
        });

        if (!session) {
            throw new Error("Invalid session data received from server");
        }

        return NextResponse.redirect(`${appUrl}/admin/licenses?shop_created=true`, 303);
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error("Erreur création boutique :", message);

        if (message.toLowerCase().includes("already") || message.includes("409")) {
            return NextResponse.redirect(`${appUrl}/admin/licenses?error=shop_already_exists`, 303);
        }

        return NextResponse.redirect(`${appUrl}/admin/licenses?error=shop_creation_failed`, 303);
    }
}