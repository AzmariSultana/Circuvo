import * as Location from "expo-location";
import { useEffect, useState } from "react";

import { emitLocation } from "./hooks";

type BroadcastState = "idle" | "active" | "denied" | "unavailable";

/**
 * While `enabled`, streams this device's position to the pickup room so the
 * household sees the collector approach. Foreground only (MOBILE_APP_PLAN.md §12.7).
 */
export function useLocationBroadcast(pickupId: string | undefined, enabled: boolean): BroadcastState {
  const [state, setState] = useState<BroadcastState>("idle");

  useEffect(() => {
    if (!pickupId || !enabled) return;
    let subscription: Location.LocationSubscription | undefined;
    let cancelled = false;

    void (async () => {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;
      if (!permission.granted) return setState("denied");
      try {
        subscription = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, timeInterval: 10_000, distanceInterval: 25 },
          ({ coords }) => emitLocation(pickupId, coords.latitude, coords.longitude),
        );
        if (cancelled) subscription.remove();
        else setState("active");
      } catch {
        if (!cancelled) setState("unavailable");
      }
    })();

    return () => {
      cancelled = true;
      subscription?.remove();
      setState("idle");
    };
  }, [pickupId, enabled]);

  return state;
}
