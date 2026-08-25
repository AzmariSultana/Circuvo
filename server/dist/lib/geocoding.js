"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GeocodingResolutionError = void 0;
exports.isGeocodingConfigured = isGeocodingConfigured;
exports.resolveAddressFromPlaceId = resolveAddressFromPlaceId;
const env_1 = require("./env");
const prisma_1 = require("./prisma");
const GEOCODE_ENDPOINT = "https://maps.googleapis.com/maps/api/geocode/json";
function isGeocodingConfigured() {
    return Boolean(env_1.env.GOOGLE_MAPS_SERVER_API_KEY);
}
class GeocodingResolutionError extends Error {
    constructor(details) {
        super(`Geocoding failed: ${details.type}`);
        this.name = "GeocodingResolutionError";
        this.details = details;
    }
}
exports.GeocodingResolutionError = GeocodingResolutionError;
const NOT_FOUND_STATUSES = new Set(["ZERO_RESULTS", "INVALID_REQUEST"]);
async function resolveAddressFromPlaceId(placeId) {
    const cached = await prisma_1.prisma.geocodeCache.findUnique({
        where: { placeId },
    });
    if (cached) {
        return {
            formattedAddress: cached.formattedAddress,
            latitude: cached.latitude,
            longitude: cached.longitude,
        };
    }
    const params = new URLSearchParams({
        place_id: placeId,
        key: env_1.env.GOOGLE_MAPS_SERVER_API_KEY,
    });
    let response;
    try {
        response = await fetch(`${GEOCODE_ENDPOINT}?${params.toString()}`);
    }
    catch (err) {
        throw new GeocodingResolutionError({
            type: "upstream_failure",
            reason: err instanceof Error ? err.message : "network error",
        });
    }
    let body;
    try {
        body = (await response.json());
    }
    catch {
        throw new GeocodingResolutionError({
            type: "upstream_failure",
            reason: "Failed to parse Google Geocoding API response",
        });
    }
    if (body.status && NOT_FOUND_STATUSES.has(body.status)) {
        throw new GeocodingResolutionError({ type: "not_found", status: body.status });
    }
    if (!response.ok) {
        throw new GeocodingResolutionError({
            type: "upstream_failure",
            reason: `Google Geocoding API returned HTTP ${response.status}${body.status ? ` (status: ${body.status})` : ""}`,
        });
    }
    if (body.status !== "OK") {
        throw new GeocodingResolutionError({
            type: "upstream_failure",
            reason: `Google Geocoding API status: ${body.status}`,
        });
    }
    const result = body.results?.[0];
    const lat = result?.geometry?.location?.lat;
    const lng = result?.geometry?.location?.lng;
    if (!result?.formatted_address || typeof lat !== "number" || typeof lng !== "number") {
        throw new GeocodingResolutionError({ type: "not_found", status: "ZERO_RESULTS" });
    }
    await prisma_1.prisma.geocodeCache.create({
        data: {
            placeId,
            formattedAddress: result.formatted_address,
            latitude: lat,
            longitude: lng,
        },
    });
    return { formattedAddress: result.formatted_address, latitude: lat, longitude: lng };
}
