import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Register | Ubumwe Archive",
  description: "Create a new Ubumwe Archive account.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
