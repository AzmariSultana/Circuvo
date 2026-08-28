export function PaymentHistorySkeleton() {
  return (
    <div className="flex flex-col gap-6 animate-pulse">
      {/* Stats Skeletons */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="bg-white border border-[#E2E8F0] rounded-md p-4 h-[85px] flex flex-col justify-center">
            <div className="w-16 h-3 bg-slate-200 rounded mb-2"></div>
            <div className="w-12 h-5 bg-slate-200 rounded"></div>
          </div>
        ))}
      </div>

      {/* Filter Skeleton */}
      <div className="bg-white border border-[#E2E8F0] rounded-md p-3 h-[60px] w-full"></div>

      {/* Cards Skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="bg-white border border-[#E2E8F0] rounded-md p-4 h-64 flex flex-col gap-4">
            <div className="flex justify-between items-start">
              <div>
                <div className="w-20 h-3 bg-slate-200 rounded mb-2"></div>
                <div className="w-24 h-6 bg-slate-200 rounded"></div>
              </div>
              <div className="flex flex-col gap-2">
                <div className="w-16 h-4 bg-slate-200 rounded"></div>
                <div className="w-16 h-4 bg-slate-200 rounded"></div>
              </div>
            </div>
            <div className="w-full h-8 bg-slate-100 rounded mb-2 mt-2"></div>
            <div className="w-full h-8 bg-slate-100 rounded mb-2"></div>
            <div className="w-3/4 h-4 bg-slate-100 rounded"></div>
          </div>
        ))}
      </div>
    </div>
  );
}
