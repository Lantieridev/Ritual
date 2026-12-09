export default function PublicProfileLoading() {
  return (
    <main className="max-w-3xl mx-auto px-6 py-12 space-y-8 animate-pulse" aria-busy="true">
      <div className="space-y-3 border-b border-ritual-border-subtle pb-6">
        <div className="h-3 w-24 bg-ritual-surface-high rounded" />
        <div className="h-12 w-56 bg-ritual-surface-high rounded" />
        <div className="h-4 w-72 bg-ritual-surface rounded" />
      </div>
      <div className="grid grid-cols-3 gap-4 border-b border-ritual-border-subtle pb-6">
        <div className="h-12 bg-ritual-surface rounded" />
        <div className="h-12 bg-ritual-surface rounded" />
        <div className="h-12 bg-ritual-surface rounded" />
      </div>
    </main>
  )
}
