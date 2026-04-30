import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Shared Document | Ubumwe Archive",
  description: "View shared document securely.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
