import type { ReactNode } from "react";
import { DashboardShell } from "./DashboardShell";

export default function Layout({ children }: { children: ReactNode }) {
  return <DashboardShell>{children}</DashboardShell>;
}
