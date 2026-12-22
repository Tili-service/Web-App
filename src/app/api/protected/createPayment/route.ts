import { NextRequest, NextResponse } from "next/server";
import { getAccessToken } from "@/lib/cookies";
import { apiFetch } from "@/lib/api";

const VALID_OFFERS = ["mensuel", "semestriel", "annuel"] as const;

type PaymentSessionResponse = {
    url?: string;
    error?: string;
};

export async function POST(request: NextRequest) {
    try {
        const formData = await request.formData();
        const offerEntry = formData.get("offer");

        if (!offerEntry || typeof offerEntry !== "string" || !VALID_OFFERS.includes(offerEntry as (typeof VALID_OFFERS)[number])) {
            throw new Error("Missing or invalid offer parameter");
        }

        const token = await getAccessToken();

        const session = await apiFetch<PaymentSessionResponse>("/licences/payment", {
            method: "POST",
            token,
            body: { offer: offerEntry },
            tokenType: "access",
            errorMessage: "Failed to create payment session",
        });

        if (!session?.url) {
            throw new Error(session?.error || "Invalid session data received from server");
        }

        return NextResponse.redirect(session.url, 303);
    } catch (error) {
        console.error("Erreur Stripe :", error);
        const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
        return NextResponse.redirect(`${appUrl}/?error=stripe_error`, 303);
    }
}