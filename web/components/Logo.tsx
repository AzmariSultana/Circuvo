import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  withLink?: boolean;
}

export function Logo({ className, withLink = true }: LogoProps) {
  const content = (
    <div className={cn("flex items-center", className)}>
      <Image
        src="/images/circuvo.png"
        alt="Circuvo Logo"
        width={200}
        height={40}
        className="h-8 w-auto object-contain"
      />
    </div>
  );

  if (withLink) {
    return <Link href="/">{content}</Link>;
  }

  return content;
}
