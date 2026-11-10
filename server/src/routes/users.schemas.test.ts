import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  updateCollectorProfileSchema,
  updateProfileSchema,
} from "./users.schemas";

const validCollectorBase = {
  vehicleType: "PICKUP_TRUCK" as const,
  vehicleNumber: "Dhaka Metro Tha 11 2233",
  licenseNumber: "DK1234567890123",
  nidNumber: "1234567890",
  serviceArea: "Gulshan 2, Dhaka",
};

describe("users.schemas (Collector & Household validation)", () => {
  it("accepts 10, 13, and 17 digit Bangladesh NIDs including Bangla numerals", () => {
    for (const rawNid of ["১২৩৪৫৬৭৮৯০", "1234567890123", "19901234567890123"]) {
      const parsed = updateCollectorProfileSchema.safeParse({
        ...validCollectorBase,
        nidNumber: rawNid,
        cityCorporation: "DNCC",
      });
      assert.equal(parsed.success, true);
    }

    const bnParsed = updateCollectorProfileSchema.safeParse({
      ...validCollectorBase,
      nidNumber: " ১২৩৪৫৬৭৮৯০ ",
    });
    assert.equal(bnParsed.success, true);
    if (bnParsed.success) {
      assert.equal(bnParsed.data.nidNumber, "1234567890");
    }
  });

  it("rejects invalid NID lengths, invalid vehicle/license formats, and unknown fields", () => {
    for (const badNid of ["123456789", "12345678901", "123456789012", "123456789012345678", "12345abcde"]) {
      assert.equal(
        updateCollectorProfileSchema.safeParse({ ...validCollectorBase, nidNumber: badNid }).success,
        false,
      );
    }

    assert.equal(
      updateCollectorProfileSchema.safeParse({ ...validCollectorBase, vehicleNumber: "BAD" }).success,
      false,
    );
    assert.equal(
      updateCollectorProfileSchema.safeParse({ ...validCollectorBase, licenseNumber: "123" }).success,
      false,
    );
    assert.equal(
      updateCollectorProfileSchema.safeParse({ ...validCollectorBase, extraField: true }).success,
      false,
    );
  });

  it("requires service area center coordinates and radius to be provided together", () => {
    assert.equal(
      updateCollectorProfileSchema.safeParse({
        ...validCollectorBase,
        serviceAreaLatitude: 23.7949,
        serviceAreaLongitude: 90.4143,
      }).success,
      false,
    );

    assert.equal(
      updateCollectorProfileSchema.safeParse({
        ...validCollectorBase,
        serviceAreaRadiusKm: 10,
      }).success,
      false,
    );

    assert.equal(
      updateCollectorProfileSchema.safeParse({
        ...validCollectorBase,
        serviceAreaLatitude: 23.7949,
        serviceAreaRadiusKm: 10,
      }).success,
      false,
    );

    assert.equal(
      updateCollectorProfileSchema.safeParse({
        ...validCollectorBase,
        serviceAreaLatitude: 23.7949,
        serviceAreaLongitude: 90.4143,
        serviceAreaRadiusKm: 101,
      }).success,
      false,
    );

    assert.equal(
      updateCollectorProfileSchema.safeParse({
        ...validCollectorBase,
        serviceAreaLatitude: 23.7949,
        serviceAreaLongitude: 90.4143,
        serviceAreaRadiusKm: 12,
      }).success,
      true,
    );
  });

  it("validates household cityCorporation, nullable email/phone cleanup, and Bangla PIN normalization", () => {
    const valid = updateProfileSchema.safeParse({
      fullName: "Nadia Rahman",
      cityCorporation: "DSCC",
      email: "  ",
      phone: "+৮৮০১৭১১-২২৩৩৪৪",
      currentPin: "১২৩৪",
      currentPassword: "",
    });
    assert.equal(valid.success, true);
    if (valid.success) {
      assert.equal(valid.data.cityCorporation, "DSCC");
      assert.equal(valid.data.email, null);
      assert.equal(valid.data.currentPin, "1234");
      assert.equal(valid.data.currentPassword, undefined);
    }

    assert.equal(updateProfileSchema.safeParse({ cityCorporation: null }).success, true);
    assert.equal(updateProfileSchema.safeParse({ cityCorporation: "KCC" }).success, false);
    assert.equal(updateProfileSchema.safeParse({ phone: "123" }).success, false);
    assert.equal(updateProfileSchema.safeParse({ latitude: 95 }).success, false);
    assert.equal(updateProfileSchema.safeParse({ unknownKey: "x" }).success, false);
  });
});
