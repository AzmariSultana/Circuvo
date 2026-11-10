import type { Metadata } from "next";
import type { ReactNode } from "react";

// Signed-in areas get a readable tab title and stay out of search engines.
export const metadata: Metadata = { title: "Government", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
