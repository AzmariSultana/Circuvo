import type { ReactNode } from "react";
import { localizedMetadata } from "@/lib/pageMeta";

// Tab title for this section (the page itself is a client component).
export const generateMetadata = localizedMetadata(
  {
    en: { title: "Feedback" },
    bn: { title: "মতামত" },
  },
);

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
