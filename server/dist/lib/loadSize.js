"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getLoadSizeKgRange = getLoadSizeKgRange;
const LOAD_SIZE_KG_RANGES = {
    SMALL: { minKg: 1, maxKg: 3 },
    MEDIUM: { minKg: 3, maxKg: 8 },
    LARGE: { minKg: 8, maxKg: 15 },
    EXTRA_LARGE: { minKg: 15, maxKg: 25 },
};
function getLoadSizeKgRange(loadSize) {
    return LOAD_SIZE_KG_RANGES[loadSize];
}
