import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Documents | Ubumwe Archive",
  description: "Manage, view, and organize all documents.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
