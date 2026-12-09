export default function AdminLoading() {
  return (
    <div className="p-6 md:p-10 max-w-5xl space-y-8 animate-pulse" aria-busy="true">
      <div className="space-y-3">
        <div className="h-3 w-24 bg-ritual-surface-high rounded" />
        <div className="h-12 w-64 bg-ritual-surface-high rounded" />
      </div>
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="h-36 bg-ritual-surface border border-ritual-border" />
        <div className="h-36 bg-ritual-surface border border-ritual-border" />
        <div className="h-36 bg-ritual-surface border border-ritual-border" />
      </div>
    </div>
  )
}
