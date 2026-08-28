import "dotenv/config";
import request from "supertest";
import { app } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { signAccessToken } from "../src/lib/jwt";
import { VerificationStatus, AccountType } from "@prisma/client";

const TAG = "verify-admin-review";
const ORIGIN = process.env.CLIENT_ORIGIN?.split(",")[0] ?? "http://localhost:3000";

function cookieHeader(token: string) {
  return `access_token=${token}`;
}

async function main() {
  const results: { step: string; pass: boolean; detail?: string }[] = [];
  const record = (step: string, pass: boolean, detail?: string) => {
    results.push({ step, pass, detail });
    console.log(`${pass ? "PASS" : "FAIL"} - ${step}${detail ? ` (${detail})` : ""}`);
  };

  // --- Seed test fixtures directly (bypassing signup/geocoding, which aren't under test) ---
  const household = await prisma.user.create({
    data: {
      email: `${TAG}-household@example.com`,
      fullName: "Verify Household",
      role: "USER",
      accountType: AccountType.HOUSEHOLD,
      isEmailVerified: true,
    },
  });

  const collectorUser = await prisma.user.create({
    data: {
      email: `${TAG}-collector@example.com`,
      fullName: "Verify Collector",
      role: "COLLECTOR",
      isEmailVerified: true,
    },
  });

  await prisma.collectorProfile.create({
    data: {
      userId: collectorUser.id,
      vehicleType: "BICYCLE_VAN",
      verificationStatus: VerificationStatus.APPROVED,
      serviceArea: "Test Area",
    },
  });

  let admin = await prisma.user.findUnique({ where: { email: process.env.ADMIN_EMAIL! } });
  if (!admin) {
    admin = await prisma.user.create({
      data: {
        email: process.env.ADMIN_EMAIL!,
        fullName: "System Admin",
        role: "ADMIN",
        isEmailVerified: true,
      },
    });
  }

  const report = await prisma.wasteAnalysisReport.create({
    data: {
      requesterId: household.id,
      needsAdminReview: true,
      reviewReason: "test: low confidence",
      confidence: 0.2,
    },
  });

  const pickup = await prisma.pickupRequest.create({
    data: {
      requesterId: household.id,
      pickupDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
      pickupFormattedAddress: "123 Test Street, Dhaka",
      placeId: `${TAG}-place-id`,
      wasteAnalysisId: report.id,
    },
  });

  const collectorToken = signAccessToken({ sub: collectorUser.id, role: "COLLECTOR", cityCorporation: null });
  const adminToken = signAccessToken({ sub: admin.id, role: "ADMIN", cityCorporation: null });

  try {
    // 1. Pickup must be HIDDEN from collector browsing while needsAdminReview is true.
    const openBefore = await request(app)
      .get("/api/v1/pickups/open")
      .set("Cookie", cookieHeader(collectorToken));
    const idsBefore: string[] = (openBefore.body?.data?.pickups ?? []).map((p: any) => p.id);
    record(
      "Pickup hidden from collectors before admin approval",
      openBefore.status === 200 && !idsBefore.includes(pickup.id),
      `status=${openBefore.status} found=${idsBefore.includes(pickup.id)}`,
    );

    // 2. Report must appear in the admin "Needs Admin Approval" queue.
    const queueBefore = await request(app)
      .get("/api/v1/admin/waste-analysis-reports")
      .set("Cookie", cookieHeader(adminToken));
    const queueIdsBefore: string[] = (queueBefore.body?.data ?? []).map((r: any) => r.id);
    record(
      "Report appears in admin approval queue before review",
      queueBefore.status === 200 && queueIdsBefore.includes(report.id),
      `status=${queueBefore.status} found=${queueIdsBefore.includes(report.id)}`,
    );

    // 3. Admin approves the report.
    const patchRes = await request(app)
      .patch(`/api/v1/admin/waste-analysis-reports/${report.id}/review`)
      .set("Cookie", cookieHeader(adminToken))
      .set("Origin", ORIGIN)
      .send({ status: "REVIEWED" });
    record("Admin approval request succeeds", patchRes.status === 200, `status=${patchRes.status} body=${JSON.stringify(patchRes.body)}`);

    // 4. Report must now be GONE from the admin queue (the bug: needsAdminReview never cleared).
    const queueAfter = await request(app)
      .get("/api/v1/admin/waste-analysis-reports")
      .set("Cookie", cookieHeader(adminToken));
    const queueIdsAfter: string[] = (queueAfter.body?.data ?? []).map((r: any) => r.id);
    record(
      "Report removed from admin approval queue after review",
      queueAfter.status === 200 && !queueIdsAfter.includes(report.id),
      `status=${queueAfter.status} stillPresent=${queueIdsAfter.includes(report.id)}`,
    );

    // 5. Pickup must now be VISIBLE to collectors.
    const openAfter = await request(app)
      .get("/api/v1/pickups/open")
      .set("Cookie", cookieHeader(collectorToken));
    const idsAfter: string[] = (openAfter.body?.data?.pickups ?? []).map((p: any) => p.id);
    record(
      "Pickup visible to collectors after admin approval",
      openAfter.status === 200 && idsAfter.includes(pickup.id),
      `status=${openAfter.status} found=${idsAfter.includes(pickup.id)}`,
    );

    // 6. DB-level confirmation of the actual fix.
    const updatedReport = await prisma.wasteAnalysisReport.findUniqueOrThrow({ where: { id: report.id } });
    record(
      "needsAdminReview flipped to false in DB",
      updatedReport.needsAdminReview === false,
      `needsAdminReview=${updatedReport.needsAdminReview} reviewStatus=${updatedReport.reviewStatus}`,
    );
  } finally {
    // --- Cleanup: remove every fixture this script created. Admin user is pre-existing, left alone. ---
    await prisma.pickupRequest.delete({ where: { id: pickup.id } }).catch(() => {});
    await prisma.wasteAnalysisReport.deleteMany({ where: { id: report.id } }).catch(() => {});
    await prisma.collectorProfile.deleteMany({ where: { userId: collectorUser.id } }).catch(() => {});
    await prisma.user.delete({ where: { id: collectorUser.id } }).catch(() => {});
    await prisma.user.delete({ where: { id: household.id } }).catch(() => {});
  }

  const allPass = results.every((r) => r.pass);
  console.log(`\n${allPass ? "ALL CHECKS PASSED" : "SOME CHECKS FAILED"}`);
  process.exit(allPass ? 0 : 1);
}

main().catch((err) => {
  console.error("Script error:", err);
  process.exit(1);
});
