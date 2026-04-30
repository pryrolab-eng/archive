import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Settings | Ubumwe Archive",
  description: "Configure system preferences and account details.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
