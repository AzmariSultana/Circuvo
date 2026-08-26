import { z } from "zod";

export const paginationQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(100).default(50),
  cursor: z.string().optional(),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

/** Spread into a findMany's args alongside `where`/`orderBy`. */
export function paginationArgs(query: PaginationQuery) {
  return {
    take: query.limit + 1,
    cursor: query.cursor ? { id: query.cursor } : undefined,
  } as const;
}

/** Pops the lookahead row (if present) and returns { items, nextCursor }. */
export function paginateResults<T extends { id: string }>(
  results: T[],
  limit: number,
): { items: T[]; nextCursor: string | null } {
  const items = [...results];
  let nextCursor: string | null = null;
  if (items.length > limit) {
    const next = items.pop();
    nextCursor = next!.id;
  }
  return { items, nextCursor };
}
