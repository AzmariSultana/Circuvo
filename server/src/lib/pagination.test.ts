import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  paginateResults,
  paginationArgs,
  paginationQuerySchema,
} from "./pagination";

describe("pagination helpers", () => {
  it("parses, coerces, and enforces bounds on pagination queries", () => {
    const defaulted = paginationQuerySchema.parse({});
    assert.deepEqual(defaulted, { limit: 50 });

    const coerced = paginationQuerySchema.parse({ limit: "25", cursor: "rec_99" });
    assert.deepEqual(coerced, { limit: 25, cursor: "rec_99" });

    assert.equal(paginationQuerySchema.safeParse({ limit: "1" }).success, true);
    assert.equal(paginationQuerySchema.safeParse({ limit: "100" }).success, true);
    assert.equal(paginationQuerySchema.safeParse({ limit: "0" }).success, false);
    assert.equal(paginationQuerySchema.safeParse({ limit: "101" }).success, false);
    assert.equal(paginationQuerySchema.safeParse({ limit: "abc" }).success, false);
  });

  it("builds Prisma take+1 lookahead and optional cursor args", () => {
    assert.deepEqual(paginationArgs({ limit: 20 }), {
      take: 21,
      cursor: undefined,
    });
    assert.deepEqual(paginationArgs({ limit: 20, cursor: "cur_1" }), {
      take: 21,
      cursor: { id: "cur_1" },
    });
  });

  it("slices lookahead rows into nextCursor without mutating input array", () => {
    const exactRows = [{ id: "a" }, { id: "b" }, { id: "c" }];
    assert.deepEqual(paginateResults(exactRows, 3), {
      items: [{ id: "a" }, { id: "b" }, { id: "c" }],
      nextCursor: null,
    });

    const withLookahead = [{ id: "1" }, { id: "2" }, { id: "3" }, { id: "4" }];
    const paged = paginateResults(withLookahead, 3);
    assert.deepEqual(paged, {
      items: [{ id: "1" }, { id: "2" }, { id: "3" }],
      nextCursor: "4",
    });
    assert.equal(withLookahead.length, 4);

    assert.deepEqual(paginateResults([], 10), { items: [], nextCursor: null });
  });
});
