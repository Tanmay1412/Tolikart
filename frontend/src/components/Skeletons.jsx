// Grey shapes in the same places as the real content, shown while it loads.

const shape = 'rounded-lg bg-line/70 motion-safe:animate-pulse'

// Screen readers hear this instead of the shapes.
function Loading({ children, label = 'Loading deals…' }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">{children}</div>
    </div>
  )
}

function SkeletonCard() {
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <div className={`aspect-square rounded-none ${shape}`} />
      <div className="space-y-3 p-3">
        <div className={`h-4 w-3/4 ${shape}`} />
        <div className={`h-6 w-1/2 ${shape}`} />
        <div className={`h-3 ${shape}`} />
        <div className={`h-4 w-2/3 ${shape}`} />
      </div>
    </div>
  )
}

export function SkeletonGrid() {
  return (
    <Loading>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
        {Array.from({ length: 4 }, (_, index) => (
          <SkeletonCard key={index} />
        ))}
      </div>
    </Loading>
  )
}

export function SkeletonHome() {
  return (
    <Loading>
      <div className="grid gap-5 md:grid-cols-[minmax(0,26rem)_1fr]">
        <div className={`aspect-square ${shape}`} />
        <div className="space-y-5 py-2 md:py-8">
          <div className={`h-10 w-4/5 ${shape}`} />
          <div className={`h-6 w-1/2 ${shape}`} />
          <div className={`h-4 ${shape}`} />
          <div className={`h-12 w-48 ${shape}`} />
        </div>
      </div>
      <div className={`mt-12 mb-4 h-7 w-44 ${shape}`} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
        {Array.from({ length: 4 }, (_, index) => (
          <SkeletonCard key={index} />
        ))}
      </div>
    </Loading>
  )
}

export function SkeletonDeal({ label = 'Loading deal…' }) {
  return (
    <Loading label={label}>
      <div className="mt-9 grid gap-6 md:grid-cols-2 md:gap-8">
        <div className={`aspect-square ${shape}`} />
        <div className="space-y-5">
          <div className={`h-9 w-3/4 ${shape}`} />
          <div className={`h-9 w-1/3 ${shape}`} />
          <div className={`h-20 ${shape}`} />
          <div className={`h-28 ${shape}`} />
          <div className={`h-12 ${shape}`} />
        </div>
      </div>
    </Loading>
  )
}

// A list of wide boxes, for My Orders, checkout and the admin pages.
export function SkeletonList({ label }) {
  return (
    <Loading label={label}>
      <div className="mt-4 space-y-4">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className={`h-32 ${shape}`} />
        ))}
      </div>
    </Loading>
  )
}
