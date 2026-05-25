"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { setAuthToken } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { UserPlus, Loader2, ArrowLeft } from "lucide-react";
import { CustomToast } from "@/components/ui/custom-toast";
import { AnimatePresence } from "framer-motion";

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    setLoading(true);
    try {
      const response = await api.post<{ accessToken: string }>(
        "/auth/register",
        { email, password, name },
      );
      setAuthToken(response.data.accessToken);
      router.replace("/dashboard");
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Failed to register. Please try again.",
      );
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
              <UserPlus className="h-6 w-6 text-zinc-900" />
              <h1 className="text-2xl font-semibold tracking-tight">
                Create Account
              </h1>
            </div>
            <p className="text-sm text-zinc-500 text-pretty">
              Join the Ubumwe Archive to securely manage and control your
              documents.
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="rounded focus-visible:ring-primary"
                placeholder="John Doe"
              />
            </div>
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
              <Label htmlFor="password">Password</Label>
              <PasswordInput
                id="password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
              <p className="text-[10px] text-zinc-400 uppercase tracking-wider">
                Minimum 8 characters
              </p>
            </div>
            <Button
              className="w-full rounded bg-primary text-white hover:bg-[#0070d9] h-10"
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Register System User
            </Button>
          </form>

          <div className="text-sm text-zinc-500">
            Already have an archive account?{" "}
            <Link
              href="/login"
              className="font-medium text-zinc-900 underline underline-offset-4"
            >
              Login here
            </Link>
          </div>
        </div>
      </Card>

      <AnimatePresence>
        {error && (
          <CustomToast
            name="Registration Error"
            message={error}
            onClose={() => setError("")}
          />
        )}
      </AnimatePresence>
    </main>
  );
}
