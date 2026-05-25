import type { Metadata } from "next";
import "./globals.css";
import { QueryProvider } from "@/components/providers/query-provider";
import { AuthProvider } from "@/components/auth/auth-provider";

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
      className="h-full antialiased"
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
