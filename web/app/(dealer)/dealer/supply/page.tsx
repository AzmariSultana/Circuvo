"use client";

import * as React from "react";
import { MapPin, PackageSearch, Phone, Star, Truck } from "lucide-react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { getCollectorSupply, type CollectorSupplyItem } from "@/lib/api/dealers";
import { cn } from "@/lib/utils";

export default function DealerSupplyPage() {
  const [supply, setSupply] = React.useState<CollectorSupplyItem[]>([]);
  const [materialFilter, setMaterialFilter] = React.useState<string>("ALL");
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setIsLoading(true);
    getCollectorSupply()
      .then((res) => setSupply(res.supply ?? []))
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : "Failed to load collector supply."),
      )
      .finally(() => setIsLoading(false));
  }, []);

  const filtered = React.useMemo(() => {
    if (materialFilter === "ALL") return supply;
    return supply.filter((s) => s.materials.some((m) => m.material === materialFilter));
  }, [supply, materialFilter]);

  return (
    <div className="flex flex-col gap-6">
      <section className="relative overflow-hidden flex flex-col gap-4 rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-5 sm:p-6 lg:p-8 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-h1 font-bold text-neutral-900">
            Available Collector Supply
          </h1>
          <p className="mt-1 text-body-sm text-neutral-600">
            Live recyclable stock held by verified collectors across Dhaka ready for commercial purchase.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {["ALL", "PLASTIC", "PAPER", "METAL", "GLASS", "ELECTRONIC"].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setMaterialFilter(cat)}
              className={cn(
                "rounded-xl px-3 py-2 text-caption font-semibold transition-colors",
                materialFilter === cat
                  ? "bg-primary-700 text-white shadow-sm"
                  : "border border-[#C5E3D4] bg-white/90 text-neutral-700 hover:bg-white",
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl border border-neutral-200 bg-white p-5" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-10 text-center">
          <PackageSearch className="mx-auto h-10 w-10 text-primary-600 mb-3" />
          <h2 className="font-heading text-h3 font-bold text-neutral-900">No Matching Stock Available</h2>
          <p className="text-body-sm text-neutral-600 mt-1">
            When collectors complete household pickups, their sorted inventory appears here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((item) => (
            <div
              key={item.collectorId}
              className="rounded-3xl border border-[#DFECE5] bg-gradient-to-b from-white via-white to-[#F4FAF7] p-5 sm:p-6 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-heading text-h4 font-bold text-neutral-900">
                        {item.collectorName}
                      </h2>
                      <span
                        className={cn(
                          "rounded-full px-2 py-1 text-[11px] font-bold",
                          item.isAvailable
                            ? "bg-primary-50 text-primary-700"
                            : "bg-neutral-100 text-neutral-600",
                        )}
                      >
                        {item.isAvailable ? "Online" : "Offline"}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 mt-1 text-caption text-neutral-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-4 w-4 text-primary-600" />
                        {item.serviceArea}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Truck className="h-4 w-4 text-primary-600" />
                        {item.vehicleType}
                      </span>
                      {item.averageRating !== null && (
                        <span className="inline-flex items-center gap-1 font-data font-semibold text-neutral-700">
                          <Star className="h-4 w-4 text-warning-500" />
                          {item.averageRating.toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-caption text-neutral-500 block">Total Stock</span>
                    <span className="font-data text-data-lg font-extrabold text-primary-700">
                      {item.totalWeightKg} kg
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-neutral-100">
                  <span className="text-caption font-semibold text-neutral-500 block mb-2">
                    Materials on Hand:
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {item.materials.map((m) => (
                      <div
                        key={m.material}
                        className="flex items-center gap-2 rounded-xl border border-[#DFECE5] bg-white px-2 py-1 shadow-sm"
                      >
                        <MaterialCategorySticker category={m.material} className="h-8 w-9" />
                        <div className="min-w-0">
                          <span className="block text-[11px] font-bold text-neutral-700 truncate">
                            {m.material}
                          </span>
                          <span className="font-data text-caption font-extrabold text-[#15803D]">
                            {m.weightKg} kg
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {item.phone && (
                <div className="mt-4 pt-3 border-t border-neutral-100 flex items-center justify-between">
                  <span className="text-caption text-neutral-500">Direct Collector Contact</span>
                  <a
                    href={`tel:${item.phone}`}
                    className="inline-flex items-center gap-2 rounded-lg bg-neutral-100 px-3 py-2 font-data text-caption font-bold text-neutral-800 hover:bg-primary-50 hover:text-primary-700"
                  >
                    <Phone className="h-4 w-4" />
                    {item.phone}
                  </a>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
