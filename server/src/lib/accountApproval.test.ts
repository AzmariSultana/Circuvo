import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { openWhileLocked } from "./accountApproval";
import { changedSensitiveFields, splitWorkAreaChange } from "./collectorReview";

describe("openWhileLocked", () => {
  it("leaves the profile, session, notifications and help open", () => {
    for (const url of [
      "/api/v1/auth/me",
      "/api/v1/users/me",
      "/api/v1/users/me/collector-profile",
      "/api/v1/users/me/verification-document",
      "/api/v1/users/me/avatar?x=1",
      "/api/v1/dealers/me",
      "/api/v1/notifications",
      "/api/v1/notifications/abc/read",
      "/api/v1/support/thread",
    ]) {
      assert.equal(openWhileLocked(url), true, url);
    }
  });

  it("closes everything a working collector or dealer does", () => {
    for (const url of [
      "/api/v1/pickups/available",
      "/api/v1/offers",
      "/api/v1/routes/active",
      "/api/v1/users/me/collector-availability",
      "/api/v1/dealers/supply",
      "/api/v1/dealers/offers",
      "/api/v1/dealers/meeting", // not /dealers/me
      "/api/v1/users/meta", // not /users/me
      "/api/v1/handovers",
      "/api/v1/messages/unread-senders",
    ]) {
      assert.equal(openWhileLocked(url), false, url);
    }
  });
});

describe("changedSensitiveFields", () => {
  const approved = { vehicleType: "BICYCLE_VAN", vehicleNumber: "Dhaka Metro Ga 11 2233", licenseNumber: "DK1234567890", nidNumber: "1234567890" };

  it("ignores unchanged values (no 'same values as now' reviews)", () => {
    assert.deepEqual(changedSensitiveFields(approved, { ...approved }), {});
  });

  it("returns only what changed", () => {
    assert.deepEqual(changedSensitiveFields(approved, { ...approved, nidNumber: "9999999999" }), { nidNumber: "9999999999" });
    assert.deepEqual(changedSensitiveFields(approved, { verificationDocumentUrl: "https://x/doc.jpg" }), {
      verificationDocumentUrl: "https://x/doc.jpg",
    });
  });
});

describe("splitWorkAreaChange", () => {
  const base = { cityCorporation: "DSCC", serviceAreaLatitude: 23.81, serviceAreaLongitude: 90.41, serviceAreaRadiusKm: 10 };

  it("saves narrowing, small ranges, re-pinning the same spot and renaming at once", () => {
    const r = splitWorkAreaChange(base, {
      cityCorporation: "DSCC",
      serviceArea: "Bashundhara, Dhaka",
      serviceAreaLatitude: 23.8102, // ~20 m away
      serviceAreaLongitude: 90.4101,
      serviceAreaRadiusKm: 15,
    });
    assert.deepEqual(r.review, {});
    assert.equal(r.direct.serviceAreaRadiusKm, 15);
    assert.equal(r.direct.serviceArea, "Bashundhara, Dhaka");
    assert.equal(splitWorkAreaChange({ ...base, serviceAreaRadiusKm: 46 }, { serviceAreaRadiusKm: 30 }).direct.serviceAreaRadiusKm, 30);
  });

  it("sends a new city, a moved base or a range past the free limit to review", () => {
    assert.deepEqual(splitWorkAreaChange(base, { cityCorporation: "DNCC" }).review, { cityCorporation: "DNCC" });
    const moved = splitWorkAreaChange(base, { serviceArea: "Mirpur", serviceAreaLatitude: 23.8, serviceAreaLongitude: 90.36 });
    assert.deepEqual(Object.keys(moved.review).sort(), ["serviceArea", "serviceAreaLatitude", "serviceAreaLongitude"]);
    assert.deepEqual(moved.direct, {});
    assert.deepEqual(splitWorkAreaChange(base, { serviceAreaRadiusKm: 40 }).review, { serviceAreaRadiusKm: 40 });
  });

  it("treats setting a city or base for the first time as finishing the profile", () => {
    const fresh = { cityCorporation: null, serviceAreaLatitude: null, serviceAreaLongitude: null, serviceAreaRadiusKm: null };
    const r = splitWorkAreaChange(fresh, { cityCorporation: "DNCC", serviceAreaLatitude: 23.8, serviceAreaLongitude: 90.4 });
    assert.deepEqual(r.review, {});
    assert.equal(r.direct.cityCorporation, "DNCC");
  });
});
