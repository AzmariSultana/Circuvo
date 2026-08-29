"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
  footer?: boolean;
}

export function BrandLogo({ className, footer }: BrandLogoProps) {
  const pathname = usePathname();

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (pathname === "/") {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
      history.replaceState(null, "", "/");
    }
  };

  if (footer) {
    return (
      <Link 
        href="/" 
        onClick={handleClick}
        className={cn("font-heading text-[18px] font-bold text-neutral-900 tracking-tight leading-none mb-1 flex items-center cursor-pointer", className)}
      >
        <Image src="/images/circuvo.png" alt="Circuvo Logo" width={200} height={115} className="h-6 w-auto rounded-sm mr-2" />
        Circuvo
      </Link>
    );
  }

  return (
    <Link 
      href="/" 
      onClick={handleClick}
      className={cn("flex flex-col", className)}
    >
      <span className="font-heading text-h4 text-neutral-900 leading-none flex items-center cursor-pointer">
        <Image src="/images/circuvo.png" alt="Circuvo Logo" width={200} height={115} className="h-6 w-auto rounded-sm mr-2" />
        Circuvo
      </span>
    </Link>
  );
}
