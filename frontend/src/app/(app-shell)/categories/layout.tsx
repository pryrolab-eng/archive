import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Categories | Ubumwe Archive",
  description: "Manage document categorization system.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
