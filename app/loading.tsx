import { Skeleton } from "@/src/core/components/ui/Skeleton"

export default function Loading() {
  return (
    <main className="min-h-screen bg-ritual-bg text-ritual-bone pt-[calc(env(safe-area-inset-top)+1.5rem)] md:pt-20 pb-[var(--ritual-mobile-clearance)] md:pb-16">
      <div className="max-w-7xl mx-auto px-6 md:px-8 space-y-8">
        <div className="space-y-4">
          <Skeleton className="h-12 w-48 bg-ritual-surface-high motion-reduce:animate-none" />
          <Skeleton className="h-4 w-full max-w-sm bg-ritual-surface motion-reduce:animate-none" />
        </div>

        {/* Grid layout similar to events/festivals */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="space-y-3 border border-ritual-border p-4 bg-ritual-surface">
              <Skeleton className="h-48 w-full bg-ritual-surface-high motion-reduce:animate-none" />
              <div className="space-y-2 pt-2">
                <Skeleton className="h-5 w-3/4 bg-ritual-surface-high motion-reduce:animate-none" />
                <Skeleton className="h-4 w-1/2 bg-ritual-surface motion-reduce:animate-none" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  )
}
