import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { guessCityCorporation } from "./cityCorporation";

describe("guessCityCorporation", () => {
  it("places well-known areas", () => {
    assert.equal(guessCityCorporation("House 12, Road 5, Section 10, Mirpur, Dhaka 1216, Bangladesh"), "DNCC");
    assert.equal(guessCityCorporation("বাড়ি ৭, রোড ৩, ধানমন্ডি, ঢাকা"), "DSCC");
    assert.equal(guessCityCorporation("Lalbagh, Dhaka"), "DSCC");
  });
  it("ignores roads named after other areas", () => {
    assert.equal(guessCityCorporation("House 5, Mirpur Road, Dhanmondi, Dhaka 1205"), "DSCC");
  });
  it("trusts an explicit city corporation name", () => {
    assert.equal(guessCityCorporation("Ward 14, Dhaka South City Corporation"), "DSCC");
  });
  it("returns null when unknown, outside Dhaka or mixed", () => {
    assert.equal(guessCityCorporation("Agrabad, Chattogram"), null);
    assert.equal(guessCityCorporation(""), null);
    assert.equal(guessCityCorporation("Gulshan, Dhanmondi"), null);
  });
});
