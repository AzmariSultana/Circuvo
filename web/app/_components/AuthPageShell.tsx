import * as React from "react";
import Link from "next/link";
import { Leaf, Recycle, Globe, CheckCircle2 } from "lucide-react";
import { Icon } from "@/components/Icon";

export interface AuthPageShellProps {
  title: string;
  subtitle: string;
  banner?: React.ReactNode;
  children: React.ReactNode;
  footerNote: React.ReactNode;
}

export function AuthPageShell({ title, subtitle, banner, children, footerNote }: AuthPageShellProps) {
  return (
    <main className="min-h-screen w-full flex bg-white">
      {/* Left Column: Branding (Hidden on mobile) */}
      <div className="hidden lg:flex lg:w-1/2 bg-neutral-900 relative overflow-hidden flex-col justify-between p-12 xl:p-24">
        {/* Abstract Background Effects */}
        <div className="absolute top-0 left-0 -translate-x-1/4 -translate-y-1/4 w-96 h-96 bg-primary-600/30 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute bottom-0 right-0 translate-x-1/4 translate-y-1/4 w-[500px] h-[500px] bg-emerald-500/20 rounded-full blur-[120px] pointer-events-none" />
        
        {/* Top: Logo */}
        <div className="relative z-10">
          <Link href="/" className="flex items-center gap-2 text-white hover:opacity-90 transition-opacity">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 text-white">
              <Icon icon={Recycle} size="md" />
            </div>
            <span className="font-heading text-2xl font-bold tracking-tight">Circuvo</span>
          </Link>
        </div>

        {/* Middle: Value Proposition */}
        <div className="relative z-10 my-auto py-12">
          <h1 className="text-4xl xl:text-5xl font-bold text-white leading-[1.15] tracking-tight mb-6">
            Join the movement towards a <span className="text-primary-400">circular economy.</span>
          </h1>
          <p className="text-lg text-neutral-400 max-w-lg mb-10">
            Circuvo bridges the gap between waste generators and recyclers, creating a transparent, rewarding, and highly efficient ecosystem for sustainable materials.
          </p>
          
          <div className="space-y-5">
            <div className="flex items-center gap-4 text-neutral-300">
              <div className="flex-shrink-0 flex h-8 w-8 items-center justify-center rounded-full bg-primary-900/50 text-primary-400">
                <Icon icon={CheckCircle2} size="sm" />
              </div>
              <span className="text-sm font-medium">Smart AI waste recognition and sorting</span>
            </div>
            <div className="flex items-center gap-4 text-neutral-300">
              <div className="flex-shrink-0 flex h-8 w-8 items-center justify-center rounded-full bg-primary-900/50 text-primary-400">
                <Icon icon={CheckCircle2} size="sm" />
              </div>
              <span className="text-sm font-medium">Earn green points and cash rewards</span>
            </div>
            <div className="flex items-center gap-4 text-neutral-300">
              <div className="flex-shrink-0 flex h-8 w-8 items-center justify-center rounded-full bg-primary-900/50 text-primary-400">
                <Icon icon={CheckCircle2} size="sm" />
              </div>
              <span className="text-sm font-medium">Seamless connection to verified collectors</span>
            </div>
          </div>
        </div>

        {/* Bottom: Environmental impact or footer */}
        <div className="relative z-10 flex items-center gap-3 text-neutral-500 text-sm font-medium">
          <Icon icon={Globe} size="sm" className="text-primary-500" />
          <span>Building a greener future, together.</span>
        </div>
      </div>

      {/* Right Column: Form */}
      <div className="flex-1 flex flex-col px-6 py-12 sm:px-12 lg:px-24 xl:px-32 relative overflow-y-auto h-screen">
        {/* Mobile Logo */}
        <div className="absolute top-8 left-6 sm:left-12 lg:hidden">
          <Link href="/" className="flex items-center gap-2 text-neutral-900">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600 text-white">
              <Icon icon={Recycle} size="sm" />
            </div>
            <span className="font-heading text-xl font-bold tracking-tight">Circuvo</span>
          </Link>
        </div>

        <div className="w-full max-w-[480px] mx-auto mt-16 lg:mt-auto mb-auto">
          <div className="mb-8">
            <h2 className="text-3xl font-bold text-neutral-900 tracking-tight">{title}</h2>
            <p className="mt-2 text-base text-neutral-500">{subtitle}</p>
          </div>

          {banner && <div className="mb-6">{banner}</div>}

          <div className="mt-2">
            {children}
          </div>

          <div className="mt-8 text-center">
            <p className="text-sm text-neutral-500 font-medium">{footerNote}</p>
          </div>
        </div>
      </div>
    </main>
  );
}
