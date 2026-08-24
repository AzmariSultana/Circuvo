import { VehicleType, LoadSize } from "@prisma/client";
import { getLoadSizeKgRange } from "./loadSize";

export const VEHICLE_CAPACITIES_KG: Record<VehicleType, number> = {
  BICYCLE_VAN: 150,
  MOTORCYCLE_VAN: 250,
  PICKUP_TRUCK: 1000,
  TRUCK: 5000,
};

export function getVehicleCapacityKg(vehicleType: VehicleType): number {
  return VEHICLE_CAPACITIES_KG[vehicleType];
}

export function getPickupEstimatedMaxWeight(
  items: Array<{ loadSize: LoadSize | null; exactWeightKg: number | null }>
): number {
  let totalWeight = 0;
  for (const item of items) {
    if (item.exactWeightKg !== null) {
      totalWeight += item.exactWeightKg;
    } else if (item.loadSize !== null) {
      const range = getLoadSizeKgRange(item.loadSize);
      totalWeight += range.maxKg;
    }
  }
  return totalWeight;
}
