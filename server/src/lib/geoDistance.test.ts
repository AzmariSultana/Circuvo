import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { boundingBox, distanceKm, isWithinRadiusKm } from "./geoDistance";

describe("geoDistance helpers", () => {
  const gulshan2 = { lat: 23.7949, lng: 90.4143 };
  const dhanmondi27 = { lat: 23.7509, lng: 90.3774 };

  it("computes zero distance for identical points and stays symmetric", () => {
    assert.equal(distanceKm(gulshan2, gulshan2), 0);
    const ab = distanceKm(gulshan2, dhanmondi27);
    const ba = distanceKm(dhanmondi27, gulshan2);
    assert.ok(Math.abs(ab - ba) < 1e-12);
    assert.ok(ab > 5.5 && ab < 7.0, `Expected Dhaka cross-city distance ~6.2km, got ${ab}`);
  });

  it("approximates 1 degree of latitude near the equator at ~111.2 km", () => {
    const km = distanceKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 });
    assert.ok(km > 111.0 && km < 111.4, `Unexpected 1-deg equator distance: ${km}`);
  });

  it("checks radius boundaries safely including zero/negative radii", () => {
    assert.equal(isWithinRadiusKm(gulshan2, gulshan2, 0), false);
    assert.equal(isWithinRadiusKm(gulshan2, gulshan2, -5), false);
    assert.equal(isWithinRadiusKm(gulshan2, gulshan2, 0.1), true);
    assert.equal(isWithinRadiusKm(dhanmondi27, gulshan2, 10), true);
    assert.equal(isWithinRadiusKm(dhanmondi27, gulshan2, 3), false);
  });

  it("computes a valid symmetric bounding box and clamps cos near poles", () => {
    const box = boundingBox(gulshan2, 10);
    const latHalfSpan = (box.latitude.lte - box.latitude.gte) / 2;
    const lngHalfSpan = (box.longitude.lte - box.longitude.gte) / 2;

    assert.ok(lngHalfSpan > latHalfSpan);
    assert.ok(
      dhanmondi27.lat >= box.latitude.gte &&
        dhanmondi27.lat <= box.latitude.lte &&
        dhanmondi27.lng >= box.longitude.gte &&
        dhanmondi27.lng <= box.longitude.lte,
    );

    const poleBox = boundingBox({ lat: 90, lng: 10 }, 5);
    assert.equal(Number.isFinite(poleBox.longitude.gte), true);
    assert.equal(Number.isFinite(poleBox.longitude.lte), true);
  });
});
