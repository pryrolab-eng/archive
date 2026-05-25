"use client";

import { useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CustomToast } from "@/components/ui/custom-toast";
import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { AnimatePresence } from "framer-motion";

type ForgotPasswordResponse = {
  message: string;
  resetUrl?: string;
};

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [resetUrl, setResetUrl] = useState("");
  const [error, setError] = useState("");

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setResetUrl("");
    setLoading(true);

    try {
      const response = await api.post<ForgotPasswordResponse>("/auth/forgot-password", {
        email,
      });
      setMessage(response.data.message);
      setResetUrl(response.data.resetUrl ?? "");
    } catch (err: any) {
      setError(err.response?.data?.message || "Could not prepare reset link. Please try again.");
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
              <MailCheck className="h-6 w-6 text-zinc-900" />
              <h1 className="text-2xl font-semibold tracking-tight">Forgot Password</h1>
            </div>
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
            <Button className="w-full rounded bg-primary text-white hover:bg-[#0070d9]" disabled={loading}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Send Reset Link
            </Button>
          </form>

          {message ? (
            <div className="rounded border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-600">
              <p>{message}</p>
              {resetUrl ? (
                <Link href={resetUrl} className="mt-2 block font-medium text-zinc-900 underline underline-offset-4">
                  Open development reset link
                </Link>
              ) : null}
            </div>
          ) : null}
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
