"use client";

import * as React from "react";
import { AlertTriangle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { Map as MapLibreMap, Marker as MapLibreMarker, GeoJSONSource } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { publicEnv } from "@/lib/env";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";
import { estimateTrip, formatKm, formatMinutes, type LatLng } from "@/lib/geo";

interface MapMarker extends LatLng {
  label?: string;
}

export interface MapProps {
  center: LatLng;
  marker?: MapMarker;
  zoom?: number;
  className?: string;
  routeOrigin?: LatLng;
  routeDestination?: LatLng;
  onRouteCalculated?: (info: { distance: string; duration: string } | null) => void;
  /** Ordered stops for a multi-stop route (drawn as numbered pins). Takes precedence over `routeDestination`. */
  waypoints?: MapMarker[];
  /** Per-leg breakdown, only when `waypoints` has more than one entry. */
  onLegsCalculated?: (legs: { distance: string; duration: string }[]) => void;
  /** Coverage circle around `marker` (or `center`), in metres. */
  circleRadiusMeters?: number;
  onMapClick?: (position: LatLng) => void;
}

// Free, keyless vector tiles (OpenStreetMap data). No per-load or per-request billing.
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const ROUTE_SOURCE = "circuvo-route";
const CIRCLE_SOURCE = "circuvo-circle";
const BRAND_GREEN = "#1F7A4D";

type LoadState = "loading" | "ready" | "error";

function circlePolygon(center: LatLng, radiusM: number, steps = 64) {
  const coords: [number, number][] = [];
  const dLat = radiusM / 111_320;
  const dLng = radiusM / (111_320 * Math.cos((center.lat * Math.PI) / 180));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    coords.push([center.lng + dLng * Math.cos(a), center.lat + dLat * Math.sin(a)]);
  }
  return { type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [coords] } };
}

function lineFeature(coords: [number, number][]) {
  return { type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: coords } };
}

function pin(label: string, color: string, defaultLabel = "Map pin") {
  const el = document.createElement("div");
  el.setAttribute("role", "img");
  // Icon codes (PIN/HOME/VAN) aren't words; screen readers get the translated label instead.
  el.setAttribute("aria-label", !label || /^[A-Z]{3,4}$/.test(label) ? defaultLabel : label);
  el.style.cssText = `min-width:34px;height:34px;padding:0 9px;border-radius:9999px;background:${color};color:#fff;border:2.5px solid #fff;box-shadow:0 4px 12px rgba(15,23,42,.28);display:flex;align-items:center;justify-content:center;font:700 13px/1 system-ui,sans-serif;letter-spacing:0.01em`;
  if (!label || label === "PIN" || label === "HOME") {
    el.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`;
  } else if (label === "VAN") {
    el.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>`;
  } else {
    el.textContent = label.length <= 3 ? label : label.slice(0, 3);
  }
  return el;
}

/**
 * Road geometry: a self-hosted OSRM (free software) when NEXT_PUBLIC_OSRM_URL
 * is set; otherwise straight segments between stops. Never a paid API.
 */
async function routeGeometry(points: LatLng[]): Promise<[number, number][]> {
  const base = publicEnv.NEXT_PUBLIC_OSRM_URL;
  const straight = points.map((p) => [p.lng, p.lat] as [number, number]);
  if (!base) return straight;
  try {
    const coords = points.map((p) => `${p.lng},${p.lat}`).join(";");
    const r = await fetch(`${base.replace(/\/$/, "")}/route/v1/driving/${coords}?overview=full&geometries=geojson`);
    const j = (await r.json()) as { routes?: { geometry: { coordinates: [number, number][] } }[] };
    return j.routes?.[0]?.geometry.coordinates ?? straight;
  } catch {
    return straight;
  }
}

export function Map({ center, marker, zoom = 14, className, routeOrigin, routeDestination, onRouteCalculated, waypoints, onLegsCalculated, circleRadiusMeters, onMapClick }: MapProps) {
  const t = useTranslations("map");
  const locale = useLocale();
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<MapLibreMap | null>(null);
  const libRef = React.useRef<typeof import("maplibre-gl") | null>(null);
  const markersRef = React.useRef<MapLibreMarker[]>([]);
  const onMapClickRef = React.useRef(onMapClick);
  const callbacksRef = React.useRef({ onRouteCalculated, onLegsCalculated });
  const [loadState, setLoadState] = React.useState<LoadState>("loading");

  React.useEffect(() => {
    onMapClickRef.current = onMapClick;
    callbacksRef.current = { onRouteCalculated, onLegsCalculated };
  });

  // One-time setup. The library is loaded only on pages that actually show a map.
  React.useEffect(() => {
    let cancelled = false;
    import("maplibre-gl")
      .then((lib) => {
        if (cancelled || !containerRef.current) return;
        libRef.current = lib;
        // Worker file copied to /public by scripts/copy-map-worker.mjs (predev/prebuild).
        lib.setWorkerUrl("/maplibre-gl-worker.mjs");
        const map = new lib.Map({
          container: containerRef.current,
          style: STYLE_URL,
          center: [center.lng, center.lat],
          zoom,
          attributionControl: { compact: true },
        });
        map.addControl(new lib.NavigationControl({ showCompass: false }), "top-right");
        map.on("click", (e) => onMapClickRef.current?.({ lat: e.lngLat.lat, lng: e.lngLat.lng }));
        map.on("load", () => !cancelled && setLoadState("ready"));
        map.on("error", (e) => {
          // Only a failed style/tiles load is fatal; individual tile hiccups are not.
          if (!map.isStyleLoaded() && !cancelled) {
            console.error("Map failed to load", e.error);
            setLoadState("error");
          }
        });
        mapRef.current = map;
      })
      .catch(() => !cancelled && setLoadState("error"));
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-time setup; centre/zoom changes handled below
  }, []);

  // Follow centre/zoom changes (e.g. zoom in once a home pin is set).
  React.useEffect(() => {
    if (loadState === "ready") mapRef.current?.easeTo({ center: [center.lng, center.lat], zoom, duration: 400 });
  }, [loadState, center.lat, center.lng, zoom]);

  const waypointsKey = JSON.stringify(waypoints ?? null);
  const stops: MapMarker[] = React.useMemo(
    () => (waypoints && waypoints.length > 0 ? waypoints : routeDestination ? [routeDestination] : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- compare by value, not identity
    [waypointsKey, routeDestination?.lat, routeDestination?.lng],
  );

  // Markers, route line and coverage circle.
  React.useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (loadState !== "ready" || !map || !lib) return;
    let cancelled = false;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    const add = (p: LatLng, el: HTMLElement) => markersRef.current.push(new lib.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(map));

    if (marker) add(marker, pin(marker.label ?? "PIN", BRAND_GREEN, t("pinAria")));
    if (routeOrigin && stops.length > 0) add(routeOrigin, pin("VAN", "#2563EB", t("pinAria")));
    stops.forEach((s, i) => add(s, pin(s.label && s.label.length <= 3 ? s.label : String(i + 1), "#0D9488", t("pinAria"))));

    const setData = (id: string, data: GeoJSON.Feature | GeoJSON.FeatureCollection, layer: () => void) => {
      const src = map.getSource(id) as GeoJSONSource | undefined;
      if (src) src.setData(data);
      else {
        map.addSource(id, { type: "geojson", data });
        layer();
      }
    };
    const empty: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };

    const circleCenter = marker ?? center;
    setData(CIRCLE_SOURCE, circleRadiusMeters ? circlePolygon(circleCenter, circleRadiusMeters) : empty, () =>
      map.addLayer({ id: CIRCLE_SOURCE, type: "fill", source: CIRCLE_SOURCE, paint: { "fill-color": BRAND_GREEN, "fill-opacity": 0.12 } }),
    );

    if (routeOrigin && stops.length > 0) {
      const points = [routeOrigin, ...stops];
      void routeGeometry(points).then((coords) => {
        if (cancelled) return;
        setData(ROUTE_SOURCE, lineFeature(coords), () =>
          map.addLayer({ id: ROUTE_SOURCE, type: "line", source: ROUTE_SOURCE, paint: { "line-color": BRAND_GREEN, "line-width": 5, "line-opacity": 0.85 } }),
        );
        const bounds = coords.reduce((b, c) => b.extend(c), new lib.LngLatBounds(coords[0], coords[0]));
        map.fitBounds(bounds, { padding: 60, maxZoom: 16, duration: 0 });

        const total = estimateTrip(points);
        callbacksRef.current.onRouteCalculated?.({ distance: formatKm(total.km, { locale }), duration: formatMinutes(total.minutes, { locale }) });
        if (stops.length > 1) {
          callbacksRef.current.onLegsCalculated?.(
            points.slice(1).map((p, i) => {
              const leg = estimateTrip([points[i], p]);
              return { distance: formatKm(leg.km, { locale }), duration: formatMinutes(leg.minutes, { locale }) };
            }),
          );
        }
      });
    } else {
      setData(ROUTE_SOURCE, empty, () => map.addLayer({ id: ROUTE_SOURCE, type: "line", source: ROUTE_SOURCE, paint: { "line-color": BRAND_GREEN, "line-width": 5 } }));
      callbacksRef.current.onRouteCalculated?.(null);
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- compare positions by value
  }, [loadState, marker?.lat, marker?.lng, marker?.label, routeOrigin?.lat, routeOrigin?.lng, stops, circleRadiusMeters]);

  return (
    <div className={cn("relative overflow-hidden rounded-2xl border border-[#CBEAD9] bg-[#F5FBF8] shadow-sm", className)}>
      <div ref={containerRef} className="h-full w-full" aria-label={t("mapLabel")} role="region" />

      {loadState === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#F5FBF8]/90 p-6 backdrop-blur-xs">
          <p className="text-body-sm font-semibold text-neutral-600">{t("loading")}</p>
        </div>
      )}

      {loadState === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#F5FBF8] p-6 text-center">
          <Icon icon={AlertTriangle} size="lg" className="text-error-500" aria-hidden />
          <p className="text-body-sm font-semibold text-neutral-800">{t("loadError")}</p>
          <p className="text-body-sm text-neutral-600">{t("checkConnection")}</p>
        </div>
      )}
    </div>
  );
}
