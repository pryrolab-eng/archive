import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Workflows | Ubumwe Archive",
  description: "Manage system tasks and approval workflows.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
