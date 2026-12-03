//ResetPasswordContent.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { Lock, ArrowLeft, Sparkles, ArrowRight, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { checkPasswordResetToken, changePasswordWithToken } from "@/services/auth.service";
import { toast } from "sonner";
import { motion } from "framer-motion";

export default function ResetPasswordContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const token = searchParams.get("token");

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isChecking, setIsChecking] = useState(true);
    const [isValidToken, setIsValidToken] = useState(false);

    const [hidePasswordConfirm, setHidePasswordConfirm] = useState(true);
    const [hidePassword, setHidePassword] = useState(true);

    useEffect(() => {
        if (!token) {
            router.replace("/");
            return;
        }

        let cancelled = false;

        const verifyToken = async () => {
            try {
                setIsChecking(true);
                await checkPasswordResetToken({ token });
                if (!cancelled) {
                    setIsValidToken(true);
                }
            } catch {
                if (!cancelled) {
                    router.replace("/forgot-password");
                    toast.info("Token invalide ou expiré")
                }
            }
            finally {
                setIsChecking(false);
            }
        };

        verifyToken();

        return () => {
            cancelled = true;
        };
    }, [token, router]);

    const submitForm = async (formData: FormData) => {
        if (!token) return;

        const password = String(formData.get("password") ?? "");
        const confirmPassword = String(formData.get("confirm-password") ?? "");

        if (password.length < 6) {
            toast.error("Le mot de passe doit contenir au moins 6 caractères");
            return;
        }

        if (password !== confirmPassword) {
            toast.error("Les mots de passe ne correspondent pas");
            return;
        }

        setIsSubmitting(true);
        try {
            await changePasswordWithToken({ token: token, password: password });
            toast.success("Mot de passe modifié");
            router.replace("/login");
        } catch (e: unknown) {
            toast.error(e instanceof Error ? e.message : "Erreur lors de la réinitialisation");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="h-screen flex overflow-hidden">
            <div className="hidden lg:flex lg:w-1/2 xl:w-[55%] relative bg-brand-ink flex-col justify-between p-12 overflow-hidden">
                <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-white/5" />
                <div className="absolute top-1/2 -right-40 w-96 h-96 rounded-full bg-white/5" />
                <div className="absolute -bottom-24 left-1/4 w-72 h-72 rounded-full bg-white/5" />

                <div className="relative z-10 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
                        <Image src="/tiliLogo.png" alt="Tili" width={28} height={28} className="w-7 h-7 object-contain" />
                    </div>
                    <span className="text-white font-bold text-xl font-display">Tili</span>
                </div>

                <motion.div
                    className="relative z-10"
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15, duration: 0.5 }}
                >
                    <div className="flex items-center gap-2 mb-6">
                        <Sparkles size={14} className="text-orange-300" />
                        <span className="text-orange-300 text-xs font-semibold uppercase tracking-widest">Logiciel de caisse</span>
                    </div>
                    <h1 className="text-4xl xl:text-5xl font-display font-bold text-white leading-tight mb-5">
                        Nouveau mot<br />de passe,<br />c'est reparti.
                    </h1>
                    <p className="text-white/50 text-base max-w-sm leading-relaxed">
                        Choisissez un nouveau mot de passe sécurisé pour accéder à votre espace Tili.
                    </p>
                </motion.div>

                <p className="relative z-10 text-white/30 text-xs">
                    © 2026 Tili — Logiciel de caisse
                </p>
            </div>

            <div className="flex-1 flex flex-col bg-white overflow-y-auto">
                <div className="lg:hidden relative bg-brand-ink px-5 pt-2.5 pb-4 overflow-hidden">
                    <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-white/5" />
                    <div className="absolute -bottom-8 -left-8 w-32 h-32 rounded-full bg-orange-500/15" />
                    <div className="absolute top-1/2 right-8 w-16 h-16 rounded-full bg-white/5" />
                    <Link href="/login" className="relative z-10 inline-flex text-white/50 hover:text-white transition-colors">
                        <ArrowLeft size={20} />
                    </Link>
                    <div className="relative z-10 flex justify-center mt-2">
                        <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center">
                            <Image src="/tiliLogo.png" alt="Tili" width={28} height={28} className="w-7 h-7 object-contain" />
                        </div>
                    </div>
                </div>

                <div className="hidden lg:block px-6 sm:px-12 lg:px-14 xl:px-20 pt-6">
                    <Link href="/login" className="inline-flex items-center gap-1.5 text-sm text-gray-400 hover:text-gray-700 transition-colors">
                        <ArrowLeft size={15} /> Retour à la connexion
                    </Link>
                </div>

                <div className="flex-1 flex flex-col justify-center px-6 sm:px-12 lg:px-14 xl:px-20">
                    <motion.div
                        className="w-full max-w-md mx-auto"
                        initial={{ opacity: 0, x: 16 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.4 }}
                    >
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.3 }}
                        >
                            <div className="mb-8">
                                <h2 className="text-3xl font-bold font-display text-gray-900">Réinitialiser le mot de passe</h2>
                                <p className="text-gray-500 mt-2 text-sm">
                                    Saisissez votre nouveau mot de passe ci-dessous.
                                </p>
                            </div>

                            {isChecking && (
                                <p className="text-sm text-gray-500">Vérification du lien en cours...</p>
                            )}

                            {!isChecking && isValidToken && (
                                <form
                                    className="space-y-5"
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        const formData = new FormData(e.currentTarget);
                                        submitForm(formData);
                                    }}
                                >
                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1.5">
                                                Nouveau mot de passe
                                            </label>
                                            <div className="relative">
                                                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                                                    <Lock size={16} />
                                                </div>
                                                <input
                                                    type={hidePassword ? "password" : "text"}
                                                    name="password"
                                                    minLength={6}
                                                    placeholder="••••••••"
                                                    autoComplete="new-password"
                                                    className="w-full pl-10 pr-11 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:border-orange-400 focus:ring-2 focus:ring-orange-100 outline-none transition-all text-sm text-gray-800"
                                                    required
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setHidePassword(!hidePassword)}
                                                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-gray-400 hover:text-gray-600 transition-colors"
                                                >
                                                    {hidePassword ? <Eye size={16} /> : <EyeOff size={16} />}
                                                </button>
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1.5">
                                                Confirmer le mot de passe
                                            </label>
                                            <div className="relative">
                                                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                                                    <Lock size={16} />
                                                </div>
                                                <input
                                                    type={hidePasswordConfirm ? "password" : "text"}
                                                    name="confirm-password"
                                                    minLength={6}
                                                    placeholder="••••••••"
                                                    autoComplete="new-password"
                                                    className="w-full pl-10 pr-11 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:border-orange-400 focus:ring-2 focus:ring-orange-100 outline-none transition-all text-sm text-gray-800"
                                                    required
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setHidePasswordConfirm(!hidePasswordConfirm)}
                                                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-gray-400 hover:text-gray-600 transition-colors"
                                                >
                                                    {hidePasswordConfirm ? <Eye size={16} /> : <EyeOff size={16} />}
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={isSubmitting}
                                        className="w-full bg-brand-ink hover:bg-brand-ink-strong text-white py-3 px-6 rounded-xl font-semibold transition-all duration-200 flex items-center justify-center gap-2 text-sm mt-2 cursor-pointer disabled:opacity-60"
                                    >
                                        {isSubmitting ? "Validation..." : "Valider le mot de passe"}
                                        <ArrowRight size={16} />
                                    </button>
                                </form>
                            )}

                            <p className="mt-6 text-center text-sm text-gray-500">
                                Vous vous souvenez de votre mot de passe ?{" "}
                                <Link href="/login" className="text-orange-600 hover:text-orange-700 font-semibold transition-colors">
                                    Se connecter
                                </Link>
                            </p>
                        </motion.div>
                    </motion.div>
                </div>
            </div>
        </div>
    );
}