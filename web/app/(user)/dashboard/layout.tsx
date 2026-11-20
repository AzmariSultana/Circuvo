import type { ReactNode } from "react";
import { localizedMetadata } from "@/lib/pageMeta";

// Signed-in areas get a readable tab title and stay out of search engines.
export const generateMetadata = localizedMetadata(
  {
    en: { title: "Dashboard" },
    bn: { title: "ড্যাশবোর্ড" },
  },
  { robots: { index: false, follow: false } },
);

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
