import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Users | Ubumwe Archive",
  description: "Manage user accounts, roles, and access.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
