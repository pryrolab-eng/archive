import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Uploads | Ubumwe Archive",
  description: "View and manage document uploads.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
