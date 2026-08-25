"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VEHICLE_CAPACITIES_KG = void 0;
exports.getVehicleCapacityKg = getVehicleCapacityKg;
exports.getPickupEstimatedMaxWeight = getPickupEstimatedMaxWeight;
const loadSize_1 = require("./loadSize");
exports.VEHICLE_CAPACITIES_KG = {
    BICYCLE_VAN: 150,
    MOTORCYCLE_VAN: 250,
    PICKUP_TRUCK: 1000,
    TRUCK: 5000,
};
function getVehicleCapacityKg(vehicleType) {
    return exports.VEHICLE_CAPACITIES_KG[vehicleType];
}
function getPickupEstimatedMaxWeight(items) {
    let totalWeight = 0;
    for (const item of items) {
        if (item.exactWeightKg !== null) {
            totalWeight += item.exactWeightKg;
        }
        else if (item.loadSize !== null) {
            const range = (0, loadSize_1.getLoadSizeKgRange)(item.loadSize);
            totalWeight += range.maxKg;
        }
    }
    return totalWeight;
}
