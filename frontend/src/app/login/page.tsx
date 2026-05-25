"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { setAuthToken } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { CustomToast } from "@/components/ui/custom-toast";
import { ShieldCheck, ArrowLeft, Loader2, ArrowRight } from "lucide-react";
import { OtpInput } from "@/components/ui/otp-input";
import { AnimatePresence } from "framer-motion";

export default function LoginPage() {
  const router = useRouter();
  const isDesignMode = process.env.NEXT_PUBLIC_DESIGN_MODE === "true";
  const [sessionExpired, setSessionExpired] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mfaToken, setMfaToken] = useState("");
  const [showMfa, setShowMfa] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [mfaAttempts, setMfaAttempts] = useState(0);
  const MAX_MFA_ATTEMPTS = 3;

  useEffect(() => {
    setSessionExpired(
      new URLSearchParams(window.location.search).get("reason") ===
        "session-expired",
    );
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    setLoading(true);
    try {
      const response = await api.post<{
        accessToken?: string;
        requires2fa?: boolean;
        mfaToken?: string;
      }>("/auth/login", {
        email,
        password,
      });

      if (response.data.requires2fa) {
        setMfaToken(response.data.mfaToken || "");
        setShowMfa(true);
      } else if (response.data.accessToken) {
        setAuthToken(response.data.accessToken);
        router.replace("/dashboard");
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "Invalid credentials");
    } finally {
      setLoading(false);
    }
  };

  const onVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await api.post<{ accessToken: string }>(
        "/auth/2fa/verify-login",
        {
          mfaToken,
          code,
        },
      );
      setAuthToken(response.data.accessToken);
      router.replace("/dashboard");
    } catch {
      const newAttempts = mfaAttempts + 1;
      setMfaAttempts(newAttempts);
      setCode("");
      if (newAttempts >= MAX_MFA_ATTEMPTS) {
        setError("Too many failed attempts. Redirecting to login...");
        setTimeout(() => {
          setShowMfa(false);
          setMfaAttempts(0);
          setMfaToken("");
          setError("");
        }, 2000);
      } else {
        setError(
          `Invalid verification code. ${MAX_MFA_ATTEMPTS - newAttempts} attempt${MAX_MFA_ATTEMPTS - newAttempts === 1 ? "" : "s"} remaining.`,
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md items-center p-4">
      <Card className="w-full relative overflow-hidden rounded border-zinc-200">
        <div className="p-8">
          {!showMfa ? (
            <div className="space-y-6 animate-in fade-in slide-in-from-left-4 duration-300">
              <div className="space-y-2">
                <h1 className="text-2xl font-semibold tracking-tight">Login</h1>
                {sessionExpired && (
                  <CustomToast
                    name="Session expired"
                    message="Your session expired. Please sign in again."
                    duration={8000}
                  />
                )}
                {isDesignMode ? (
                  <p className="text-sm text-zinc-500">
                    Design mode is enabled. Use any credentials to enter the
                    dashboard.
                  </p>
                ) : (
                  <p className="text-sm text-zinc-500 text-pretty">
                    Enter your credentials to access your archive.
                  </p>
                )}
              </div>
              <form onSubmit={onSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="rounded focus-visible:ring-primary"
                    placeholder="name@example.com"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <Label htmlFor="password">Password</Label>
                    <Link
                      href="/forgot-password"
                      className="text-xs font-medium text-zinc-600 hover:text-zinc-900"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <PasswordInput
                    id="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                  />
                </div>
                <Button
                  className="w-full rounded bg-primary text-white hover:bg-[#0070d9]"
                  disabled={loading}
                >
                  {loading ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : null}
                  {isDesignMode ? "Enter Dashboard" : "Login"}
                </Button>
              </form>
              <div className="text-sm text-zinc-500">
                No account?{" "}
                <Link
                  href="/register"
                  className="font-medium text-zinc-900 underline underline-offset-4"
                >
                  Register
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
              <div className="space-y-2">
                <button
                  onClick={() => setShowMfa(false)}
                  className="group flex items-center gap-2 text-xs text-zinc-500 hover:text-zinc-900 transition-colors"
                >
                  <ArrowLeft className="h-3 w-3 transition-transform group-hover:-translate-x-0.5" />
                  Back to login
                </button>
                <div className="flex items-center gap-2 pt-2">
                  <ShieldCheck className="h-6 w-6 text-zinc-900" />
                  <h1 className="text-2xl font-semibold tracking-tight">
                    Two-Factor Auth
                  </h1>
                </div>
                <p className="text-sm text-zinc-500">
                  Enter the 6-digit code from your authenticator app to verify
                  your identity.
                </p>
              </div>
              <form onSubmit={onVerifyMfa} className="space-y-4">
                <div className="space-y-2">
                  <Label
                    htmlFor="code"
                    className="text-xs uppercase tracking-wider text-zinc-500"
                  >
                    Verification Code
                  </Label>
                  <OtpInput
                    value={code}
                    onChange={setCode}
                    disabled={loading}
                  />
                  {/* Attempt indicators */}
                  <div className="flex items-center justify-center gap-1.5 pt-1">
                    {Array.from({ length: MAX_MFA_ATTEMPTS }).map((_, i) => (
                      <div
                        key={i}
                        className={`h-1.5 w-6 rounded-full transition-colors ${
                          i < mfaAttempts ? "bg-red-400" : "bg-zinc-200"
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <Button
                  type="submit"
                  className="w-full bg-primary border-[#0070d9] text-white hover:bg-[#006bd1] rounded h-12 flex items-center justify-between px-6 transition-all group"
                  disabled={loading}
                >
                  {loading ? (
                    <div className="flex items-center gap-2">
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      <span>Authenticating...</span>
                    </div>
                  ) : (
                    <>
                      <span>Login</span>
                      <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </Button>
              </form>
            </div>
          )}
        </div>
      </Card>

      <AnimatePresence>
        {error && (
          <CustomToast
            name="Authentication Error"
            message={error}
            onClose={() => setError("")}
          />
        )}
      </AnimatePresence>
    </main>
  );
}
