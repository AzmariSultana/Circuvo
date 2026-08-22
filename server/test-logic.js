const items = [{
  exactWeightKg: 1,
  loadSize: "SMALL",
}];

const getLoadSizeKgRange = () => ({ minKg: 1, maxKg: 3 });

const calc = items.reduce(
  (sum, item) => {
    let min = 0, max = 0;
    if (item.exactWeightKg) {
      min = max = item.exactWeightKg;
    } else if (item.loadSize) {
      const range = getLoadSizeKgRange(item.loadSize);
      min = range.minKg;
      max = range.maxKg;
    } else if (item.quantityUnit === 'kg' && item.quantity) {
      min = max = item.quantity;
    }
    return { minKg: sum.minKg + min, maxKg: sum.maxKg + max };
  },
  { minKg: 0, maxKg: 0 },
);

console.log(calc);
