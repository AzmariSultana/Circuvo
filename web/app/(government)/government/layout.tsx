"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth, useRequireRole } from "@/lib/auth/AuthContext";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/Button";
import { cn } from "@/lib/utils";
import { 
  BarChart3, 
  Map, 
  PieChart, 
  FileText, 
  Leaf, 
  Settings, 
  LogOut,
  LayoutDashboard
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/government", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/government/categories", label: "Waste Categories", icon: PieChart },
  { href: "/government/hotspots", label: "Waste Hotspots", icon: Map },
  { href: "/government/sustainability", label: "Sustainability", icon: Leaf },
  { href: "/government/reports", label: "Reports", icon: FileText },
];

export default function GovernmentLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  React.useEffect(() => {
    let rafId: number;
    if (!isLoading && pathname !== "/government/login") {
      if (!user || user.role !== "GOVERNMENT") {
        rafId = requestAnimationFrame(() => router.replace("/government/login"));
      }
    }
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [user, isLoading, pathname, router]);

  if (isLoading) return null;

  // Don't render the sidebar/header on the login page itself
  if (pathname === "/government/login") {
    return <>{children}</>;
  }

  const sidebar = (
    <aside className="fixed inset-y-0 left-0 z-50 w-64 bg-[#0F172A] text-white flex flex-col transition-transform duration-300 hidden md:flex border-r border-[#1E293B]">
      <div className="flex shrink-0 items-center justify-between px-6 h-[88px] border-b border-[#1E293B] bg-[#0F172A]">
        <div className="flex flex-col justify-center">
          <Link href="/" className="font-brand text-3xl font-bold tracking-wide text-white drop-shadow-md leading-none">
            Circuvo
          </Link>
          <span className="text-xs uppercase tracking-wider text-[#059669] mt-1 font-semibold">
            Government Portal
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-6 px-4 space-y-1">
        <p className="px-2 mb-4 text-xs font-semibold uppercase tracking-wider text-[#64748B]">Analytics Portal</p>
        
        {NAV_ITEMS.map((item) => {
          const isActive = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all",
                isActive 
                  ? "bg-[#166534] text-white shadow-sm" 
                  : "text-[#94A3B8] hover:bg-[#1E293B] hover:text-white"
              )}
            >
              <Icon size={18} className={cn(isActive ? "text-white" : "text-[#64748B]")} />
              {item.label}
            </Link>
          );
        })}
      </div>

      <div className="p-4 border-t border-[#1E293B] bg-[#0F172A] space-y-2">
        <Link
          href="/government/settings"
          className={cn(
            "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all text-[#94A3B8] hover:bg-[#1E293B] hover:text-white",
            pathname === "/government/settings" && "bg-[#166534] text-white shadow-sm"
          )}
        >
          <Settings size={18} className="text-[#64748B]" />
          Settings
        </Link>
        <button
          onClick={async () => {
            await logout();
            router.push("/government/login");
          }}
          className="flex w-full items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all text-[#94A3B8] hover:bg-[#1E293B] hover:text-white"
        >
          <LogOut size={18} className="text-[#64748B]" />
          Log Out
        </button>
      </div>
    </aside>
  );

  const header = (
    <header className="md:hidden flex items-center justify-between h-16 px-4 bg-[#0F172A] text-white">
      <div className="flex flex-col justify-center">
        <Link href="/" className="font-brand text-xl font-bold tracking-wide text-white drop-shadow-md leading-none">
          Circuvo
        </Link>
        <span className="text-[10px] uppercase tracking-wider text-[#059669] mt-0.5 font-semibold">
          Government Portal
        </span>
      </div>
      <Button variant="ghost" size="sm" onClick={() => logout()} className="text-[#94A3B8] hover:text-white hover:bg-[#1E293B]">
        Log Out
      </Button>
    </header>
  );

  return (
    <DashboardLayout sidebar={sidebar} header={header} bgClassName="bg-white">
      <div className="md:ml-64 p-6 md:p-8 max-w-[1600px] mx-auto w-full min-h-screen">
        {children}
      </div>
    </DashboardLayout>
  );
}
