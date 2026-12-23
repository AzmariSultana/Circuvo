import type { ReactNode } from "react";
import { localizedMetadata } from "@/lib/pageMeta";

// Signed-in areas get a readable tab title and stay out of search engines.
export const generateMetadata = localizedMetadata(
  {
    en: { title: "Government" },
    bn: { title: "সরকারি পোর্টাল" },
  },
  { robots: { index: false, follow: false, nocache: true, noarchive: true, nosnippet: true } },
);

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
