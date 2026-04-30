"use client";

import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { QRCodeSVG } from "qrcode.react";
import { ShieldCheck, Copy, Check, Loader2, AlertCircle } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";

interface TwoFactorSetupModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TwoFactorSetupModal({ open, onOpenChange }: TwoFactorSetupModalProps) {
  const { refreshUser } = useAuth();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [qrData, setQrData] = useState<{ secret: string; qrCodeUrl: string } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open && step === 1) {
      generateSecret();
    }
  }, [open]);

  const generateSecret = async () => {
    setLoading(true);
    try {
      const response = await api.post<{ secret: string; qrCodeUrl: string }>("/auth/2fa/generate");
      setQrData(response.data);
    } catch (err) {
      setError("Failed to generate 2FA secret. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const onEnable = async () => {
    if (code.length !== 6) return;
    setLoading(true);
    setError("");
    try {
      await api.post("/auth/2fa/enable", { code });
      await refreshUser();
      setStep(3);
    } catch (err) {
      setError("Invalid verification code. Please check your app and try again.");
    } finally {
      setLoading(false);
    }
  };

  const copySecret = () => {
    if (!qrData) return;
    navigator.clipboard.writeText(qrData.secret);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[450px]">
        {step === 1 && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-zinc-900" />
                Setup Two-Factor Authentication
              </DialogTitle>
              <DialogDescription>
                Enhance your account security by adding a secondary verification layer.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-6 py-4">
              <div className="flex flex-col items-center justify-center space-y-4 rounded-xl border border-dashed border-zinc-200 bg-zinc-50 p-6">
                {qrData ? (
                  <div className="rounded-lg bg-white p-4 shadow-sm">
                    <img src={qrData.qrCodeUrl} alt="2FA QR Code" className="h-40 w-40" />
                  </div>
                ) : (
                  <div className="flex h-40 w-40 items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-zinc-300" />
                  </div>
                )}
                <p className="text-center text-xs text-zinc-500">
                  Scan this QR code with your authenticator app (Google Authenticator, Authy, etc.)
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)} className="rounded">Cancel</Button>
              <Button 
                onClick={() => setStep(2)} 
                disabled={!qrData}
                className="rounded bg-primary text-white hover:bg-[#0070d9]"
              >
                Next
              </Button>
            </DialogFooter>
          </>
        )}

        {step === 2 && (
          <>
            <DialogHeader>
              <DialogTitle>Verify Code</DialogTitle>
              <DialogDescription>
                Enter the 6-digit code from your authenticator app to complete setup.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-8">
              <div className="space-y-2">
                <Input
                  autoFocus
                  placeholder="000000"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  className="text-center text-3xl font-bold tracking-[0.5em] h-16 rounded focus-visible:ring-primary"
                />
                {error && (
                  <div className="flex items-center gap-2 text-sm text-red-600 mt-2 bg-red-50 p-2 border border-red-100">
                    <AlertCircle className="h-4 w-4" />
                    {error}
                  </div>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setStep(1)} className="rounded">Back</Button>
              <Button 
                onClick={onEnable} 
                className="rounded bg-primary text-white hover:bg-[#0070d9]"
                disabled={code.length !== 6 || loading}
              >
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Verify & Activate
              </Button>
            </DialogFooter>
          </>
        )}

        {step === 3 && (
          <div className="py-12 text-center space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100 p-2">
              <Check className="h-8 w-8 text-green-600" />
            </div>
            <div className="space-y-2">
              <DialogTitle className="text-xl">Stack Security Activated</DialogTitle>
              <DialogDescription className="text-zinc-600">
                Two-factor authentication has been successfully enabled on your account.
              </DialogDescription>
            </div>
            <div className="pt-6">
              <Button onClick={() => onOpenChange(false)} className="rounded w-full bg-primary hover:bg-[#0070d9]">
                Close
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
