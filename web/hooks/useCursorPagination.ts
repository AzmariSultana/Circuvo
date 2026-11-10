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
  options?: { pollIntervalMs?: number; refreshOnFocus?: boolean },
) {
  const [items, setItems] = React.useState<T[]>([]);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const [isInitialLoading, setIsInitialLoading] = React.useState(true);
  const [error, setError] = React.useState<Error | null>(null);
  const [hasLoadedMore, setHasLoadedMore] = React.useState(false);
  const lastRefreshAtRef = React.useRef<number>(0);

  const load = React.useCallback(
    (cursor?: string) => {
      setIsLoading(true);
      setError(null);
      return fetchPage(cursor)
        .then((res) => {
          lastRefreshAtRef.current = Date.now();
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
    let cancelled = false;
    fetchPage(undefined)
      .then((res) => {
        if (cancelled) return;
        lastRefreshAtRef.current = Date.now();
        setHasLoadedMore(false);
        setItems(res.items);
        setNextCursor(res.nextCursor);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err : new Error(String(err)));
      })
      .finally(() => {
        if (cancelled) return;
        setIsLoading(false);
        setIsInitialLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchPage]);

  React.useEffect(() => {
    if (!options?.pollIntervalMs || hasLoadedMore) return;

    const interval = setInterval(() => {
      // Background poll doesn't set isLoading=true to avoid UI flicker
      fetchPage(undefined)
        .then((res) => {
          lastRefreshAtRef.current = Date.now();
          setItems(res.items);
          setNextCursor(res.nextCursor);
        })
        .catch(console.error);
    }, options.pollIntervalMs);

    return () => clearInterval(interval);
  }, [fetchPage, options?.pollIntervalMs, hasLoadedMore]);

  React.useEffect(() => {
    if (!options?.refreshOnFocus || hasLoadedMore) return;

    const refreshQuietly = () => {
      if (document.visibilityState && document.visibilityState !== "visible") return;
      if (Date.now() - lastRefreshAtRef.current < 5000) return;
      lastRefreshAtRef.current = Date.now();
      fetchPage(undefined)
        .then((res) => {
          setItems(res.items);
          setNextCursor(res.nextCursor);
        })
        .catch(console.error);
    };

    window.addEventListener("focus", refreshQuietly);
    document.addEventListener("visibilitychange", refreshQuietly);
    return () => {
      window.removeEventListener("focus", refreshQuietly);
      document.removeEventListener("visibilitychange", refreshQuietly);
    };
  }, [fetchPage, options?.refreshOnFocus, hasLoadedMore]);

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
