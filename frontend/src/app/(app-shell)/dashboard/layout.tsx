import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard | Ubumwe Archive",
  description: "System overview and performance metrics.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
