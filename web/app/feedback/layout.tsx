import type { Metadata } from "next";
import type { ReactNode } from "react";

// Tab title for this section (the page itself is a client component).
export const metadata: Metadata = { title: "Feedback" };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
