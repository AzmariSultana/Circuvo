"use client";

import * as React from "react";

export interface PaginatedResult<T> {
  items: T[];
  nextCursor: string | null;
}

/**
 * Fetches page 1 on mount, exposes `loadMore()` for subsequent pages.
 * `fetchPage` must be stable (e.g. wrapped in useCallback) — it re-runs
 * the initial fetch whenever its identity changes.
 */
export function useCursorPagination<T>(
  fetchPage: (cursor: string | undefined) => Promise<PaginatedResult<T>>,
  options?: { pollIntervalMs?: number }
) {
  const [items, setItems] = React.useState<T[]>([]);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const [isInitialLoading, setIsInitialLoading] = React.useState(true);
  const [error, setError] = React.useState<Error | null>(null);
  const [hasLoadedMore, setHasLoadedMore] = React.useState(false);

  const load = React.useCallback(
    (cursor?: string) => {
      setIsLoading(true);
      setError(null);
      return fetchPage(cursor)
        .then((res) => {
          setItems((prev) => {
            if (cursor) {
              setHasLoadedMore(true);
              return [...prev, ...res.items];
            }
            return res.items;
          });
          setNextCursor(res.nextCursor);
        })
        .catch((err: unknown) => setError(err instanceof Error ? err : new Error(String(err))))
        .finally(() => {
          setIsLoading(false);
          setIsInitialLoading(false);
        });
    },
    [fetchPage],
  );

  React.useEffect(() => {
    void load(undefined);
  }, [load]);

  React.useEffect(() => {
    if (!options?.pollIntervalMs || hasLoadedMore) return;

    const interval = setInterval(() => {
      // Background poll doesn't set isLoading=true to avoid UI flicker
      fetchPage(undefined)
        .then((res) => {
          setItems(res.items);
          setNextCursor(res.nextCursor);
        })
        .catch(console.error);
    }, options.pollIntervalMs);

    return () => clearInterval(interval);
  }, [fetchPage, options?.pollIntervalMs, hasLoadedMore]);

  const loadMore = React.useCallback(() => {
    if (nextCursor) void load(nextCursor);
  }, [nextCursor, load]);

  return {
    items,
    setItems,
    isLoading,
    isInitialLoading,
    error,
    hasMore: nextCursor !== null,
    loadMore,
    reload: () => load(undefined),
  };
}
