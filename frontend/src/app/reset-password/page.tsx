"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { CustomToast } from "@/components/ui/custom-toast";
import { ArrowLeft, Loader2, LockKeyhole } from "lucide-react";
import { AnimatePresence } from "framer-motion";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setToken(params.get("token") ?? "");
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!token) {
      setError("Password reset link is missing a token.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await api.post("/auth/reset-password", {
        token,
        password,
      });
      setSuccess(true);
      setTimeout(() => router.replace("/login"), 1800);
    } catch (err: any) {
      setError(err.response?.data?.message || "Could not reset password. Please request a new link.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md items-center p-4">
      <Card className="w-full relative overflow-hidden rounded border-zinc-200">
        <div className="p-8 space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
          <div className="space-y-2">
            <Link
              href="/login"
              className="group flex items-center gap-2 text-xs text-zinc-500 hover:text-zinc-900 transition-colors mb-4"
            >
              <ArrowLeft className="h-3 w-3 transition-transform group-hover:-translate-x-0.5" />
              Back to login
            </Link>
            <div className="flex items-center gap-2">
              <LockKeyhole className="h-6 w-6 text-zinc-900" />
              <h1 className="text-2xl font-semibold tracking-tight">Reset Password</h1>
            </div>
            <p className="text-sm text-zinc-500 text-pretty">
              Choose a new password for your Ubumwe Archive account.
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="password">New Password</Label>
              <PasswordInput
                id="password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm Password</Label>
              <PasswordInput
                id="confirm-password"
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                required
              />
            </div>
            <Button className="w-full rounded bg-primary text-white hover:bg-[#0070d9]" disabled={loading || success}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {success ? "Password Updated" : "Reset Password"}
            </Button>
          </form>
        </div>
      </Card>

      <AnimatePresence>
        {error && (
          <CustomToast
            name="Password Reset Error"
            message={error}
            onClose={() => setError("")}
          />
        )}
      </AnimatePresence>
    </main>
  );
}
