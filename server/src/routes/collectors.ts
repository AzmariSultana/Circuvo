import { Router } from "express";
import { prisma } from "../lib/prisma";
import { getVerifiedCollectorsSchema } from "./collectors.schemas";
import { sendError, sendData } from "../lib/apiResponse";
import { boundingBox, distanceKm, MAX_COLLECTOR_MATCH_DISTANCE_KM } from "../lib/geoDistance";
import { requireAuth, requireRole } from "../lib/rbac";
import { asyncHandler } from "../lib/asyncHandler";

export const collectorsRouter = Router();

/** Cap on rows scanned per directory request (results are distance/rating sorted). */
const DIRECTORY_SCAN_LIMIT = 300;
const DIRECTORY_RESULT_LIMIT = 100;

// Signed-in, verified households (and admins) only: this lists real people's
// names and phone numbers, so it must never be scrapable anonymously.
collectorsRouter.get("/", requireAuth, requireRole("USER", "ADMIN"), asyncHandler(async (req, res) => {
  const parsed = getVerifiedCollectorsSchema.safeParse(req.query);
  if (!parsed.success) {
    sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
    return;
  }

  const { serviceArea, vehicleType, lat, lng, minRating, sort } = parsed.data;

  const collectors = await prisma.user.findMany({
    where: {
      role: "COLLECTOR",
      isBanned: false,
      collectorProfile: {
        verificationStatus: "APPROVED",
        ...(serviceArea ? { serviceArea } : {}),
        ...(vehicleType ? { vehicleType } : {}),
        ...(minRating ? { averageRating: { gte: minRating } } : {}),
        // Index-friendly prefilter: collectors whose base is within the max match distance.
        ...(lat !== undefined && lng !== undefined
          ? (({ latitude, longitude }) => ({ serviceAreaLatitude: latitude, serviceAreaLongitude: longitude }))(
              boundingBox({ lat, lng }, MAX_COLLECTOR_MATCH_DISTANCE_KM),
            )
          : {}),
      },
    },
    select: {
      id: true,
      fullName: true,
      avatarUrl: true,
      phone: true,
      collectorProfile: {
        select: {
          averageRating: true,
          totalRatings: true,
          vehicleType: true,
          serviceArea: true,
          serviceAreaLatitude: true,
          serviceAreaLongitude: true,
          serviceAreaRadiusKm: true,
        },
      },
    },
    orderBy: { collectorProfile: { averageRating: { sort: "desc", nulls: "last" } } },
    take: DIRECTORY_SCAN_LIMIT,
  });

  // Flatten the response
  let directory = collectors
    .filter((c) => c.collectorProfile) // Just in case
    .map((c) => {
      const profile = c.collectorProfile!;
      const distance =
        lat !== undefined &&
        lng !== undefined &&
        profile.serviceAreaLatitude !== null &&
        profile.serviceAreaLongitude !== null
          ? distanceKm({ lat, lng }, { lat: profile.serviceAreaLatitude, lng: profile.serviceAreaLongitude })
          : null;

      return {
        id: c.id,
        fullName: c.fullName,
        avatarUrl: c.avatarUrl,
        phone: c.phone,
        averageRating: profile.averageRating,
        totalRatings: profile.totalRatings,
        vehicleType: profile.vehicleType,
        serviceArea: profile.serviceArea,
        hasServiceLocation: profile.serviceAreaLatitude !== null && profile.serviceAreaLongitude !== null,
        distanceKm: distance,
        // Each collector's own configured coverage radius, falling back to
        // the platform default for collectors who never set one.
        matchRadiusKm: profile.serviceAreaRadiusKm ?? MAX_COLLECTOR_MATCH_DISTANCE_KM,
      };
    });

  if (lat !== undefined && lng !== undefined) {
    directory = directory
      .filter((c) => c.hasServiceLocation)
      .filter((c) => c.distanceKm !== null && c.distanceKm <= c.matchRadiusKm);
  }

  // Consistent comparator: by rating, or by distance with unknown distances last.
  const byRating = (a: (typeof directory)[number], b: (typeof directory)[number]) => (b.averageRating ?? 0) - (a.averageRating ?? 0);
  directory.sort((a, b) => {
    if (sort === "rating") return byRating(a, b);
    const da = a.distanceKm ?? Infinity;
    const db = b.distanceKm ?? Infinity;
    return da === db ? byRating(a, b) : da - db;
  });

  const response = directory.slice(0, DIRECTORY_RESULT_LIMIT).map((c) => ({
    id: c.id,
    fullName: c.fullName,
    avatarUrl: c.avatarUrl,
    phone: c.phone,
    averageRating: c.averageRating,
    totalRatings: c.totalRatings,
    vehicleType: c.vehicleType,
    serviceArea: c.serviceArea,
    distanceKm: c.distanceKm,
  }));

  sendData(res, 200, response);
}));
