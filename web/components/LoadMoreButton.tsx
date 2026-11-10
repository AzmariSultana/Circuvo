"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/Button";
import { cn } from "@/lib/utils";

interface LoadMoreButtonProps {
  hasMore: boolean;
  isLoading: boolean;
  onClick: () => void;
  className?: string;
}

export function LoadMoreButton({ hasMore, isLoading, onClick, className }: LoadMoreButtonProps) {
  const tCommon = useTranslations("common");
  if (!hasMore) return null;

  return (
    <Button variant="secondary" size="sm" onClick={onClick} disabled={isLoading} className={cn("min-h-[48px] px-5 text-[14px]", className)}>
      {isLoading ? tCommon("loadingMore") : tCommon("loadMore")}
    </Button>
  );
}
