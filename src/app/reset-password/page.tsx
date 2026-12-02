// page.tsx
import { Suspense } from "react";
import ResetPasswordContent from "./ResetPasswordContent";

export default function ResetPasswordPage() {
    return (
        <Suspense fallback={<div className="h-screen bg-white" />}>
            <ResetPasswordContent />
        </Suspense>
    );
}