export function DashboardSkeleton() {
  return (
    <div className="space-y-5 animate-rise-in">
      <div className="grid grid-cols-1 lg:grid-cols-[0.95fr_1.15fr_0.95fr] gap-4">
        <div className="soft-card p-5 space-y-4">
          <div className="h-5 w-32 rounded-full shimmer" />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-1.5">
              <div className="h-3 w-24 rounded-full shimmer" />
              <div className="h-4 w-40 rounded-full shimmer" />
            </div>
          ))}
        </div>
        <div className="space-y-4">
          <div className="soft-card p-5 space-y-3">
            <div className="h-5 w-24 rounded-full shimmer" />
            <div className="grid grid-cols-2 gap-3">
              <div className="h-20 rounded-2xl shimmer" />
              <div className="h-20 rounded-2xl shimmer" />
            </div>
            <div className="h-16 rounded-2xl shimmer" />
          </div>
          <div className="h-28 rounded-[22px] shimmer" />
        </div>
        <div className="soft-card p-5 space-y-3">
          <div className="h-5 w-24 rounded-full shimmer" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-6 rounded-full shimmer" />
          ))}
          <div className="h-11 rounded-full shimmer mt-4" />
        </div>
      </div>

      <div className="soft-card p-5 space-y-3">
        <div className="h-48 rounded-[20px] shimmer" />
        <div className="h-7 w-60 rounded-full shimmer" />
        <div className="h-4 w-40 rounded-full shimmer" />
        <div className="h-11 rounded-full shimmer" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="soft-card p-3 space-y-3">
            <div className="h-32 rounded-[18px] shimmer" />
            <div className="h-4 w-3/4 rounded-full shimmer" />
            <div className="h-3 w-1/2 rounded-full shimmer" />
            <div className="flex justify-between">
              <div className="h-5 w-14 rounded-full shimmer" />
              <div className="h-7 w-16 rounded-full shimmer" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MenuSkeleton() {
  return (
    <div className="space-y-5 animate-rise-in">
      <div className="soft-card p-6 grid grid-cols-1 md:grid-cols-[0.95fr_1.3fr] gap-6 items-center">
        <div className="h-52 rounded-[20px] shimmer" />
        <div className="space-y-3">
          <div className="h-9 w-2/3 rounded-full shimmer" />
          <div className="h-4 w-1/3 rounded-full shimmer" />
          <div className="flex gap-6 pt-2">
            <div className="h-10 w-16 rounded-xl shimmer" />
            <div className="h-10 w-16 rounded-xl shimmer" />
            <div className="h-10 w-24 rounded-xl shimmer" />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.5fr)_minmax(310px,0.8fr)] gap-5">
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="soft-card p-5 flex items-center justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="h-5 w-48 rounded-full shimmer" />
                <div className="h-4 w-20 rounded-full shimmer" />
                <div className="h-3 w-36 rounded-full shimmer" />
              </div>
              <div className="h-20 w-20 rounded-2xl shimmer shrink-0" />
            </div>
          ))}
        </div>
        <div className="soft-card p-5 h-72 shimmer" />
      </div>
    </div>
  );
}

export function OrdersSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_0.9fr] gap-5 animate-rise-in">
      <div className="soft-card p-6 space-y-4">
        <div className="h-8 w-44 rounded-full shimmer" />
        <div className="h-4 w-32 rounded-full shimmer" />
        {[0, 1].map((i) => (
          <div key={i} className="h-14 rounded-2xl shimmer" />
        ))}
        <div className="space-y-3 pt-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-6 w-48 rounded-full shimmer" />
          ))}
        </div>
      </div>
      <div className="soft-card p-5 space-y-4">
        <div className="h-56 rounded-[18px] shimmer" />
        <div className="h-6 rounded-full shimmer" />
        <div className="h-11 rounded-full shimmer" />
      </div>
    </div>
  );
}

export function OpsSkeleton() {
  return (
    <div className="space-y-5 animate-rise-in">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="soft-card p-5 space-y-2">
            <div className="h-3 w-20 rounded-full shimmer" />
            <div className="h-7 w-16 rounded-full shimmer" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_0.9fr] gap-5">
        <div className="soft-card h-64 shimmer" />
        <div className="space-y-4">
          <div className="soft-card h-40 shimmer" />
          <div className="soft-card h-40 shimmer" />
        </div>
      </div>
    </div>
  );
}
