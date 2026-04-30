import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { QueryProvider } from "@/components/providers/query-provider";
import { AuthProvider } from "@/components/auth/auth-provider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Ubumwe Archive",
  description: "Document Management System & Archive",
};

import { ToastProvider } from "@/components/providers/toast-provider";
import { RequestAccessProvider } from "@/components/providers/request-access-provider";
import { NotificationSocketProvider } from "@/contexts/notification-socket-context";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full bg-zinc-50 text-zinc-900" suppressHydrationWarning={true}>
        <QueryProvider>
          <AuthProvider>
            <ToastProvider>
              <NotificationSocketProvider>
                <RequestAccessProvider>
                  {children}
                </RequestAccessProvider>
              </NotificationSocketProvider>
            </ToastProvider>
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
