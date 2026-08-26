import { Button } from "@/components/Button";

interface LoadMoreButtonProps {
  hasMore: boolean;
  isLoading: boolean;
  onClick: () => void;
  className?: string;
}

export function LoadMoreButton({ hasMore, isLoading, onClick, className }: LoadMoreButtonProps) {
  if (!hasMore) return null;

  return (
    <Button variant="secondary" size="sm" onClick={onClick} disabled={isLoading} className={className}>
      {isLoading ? "Loading…" : "Load more"}
    </Button>
  );
}
