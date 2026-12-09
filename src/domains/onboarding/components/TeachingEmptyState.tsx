'use client';

interface TeachingEmptyStateProps {
  title: string;
  body: string;
  ctaLabel: string;
  onAction: () => void;
}

export function TeachingEmptyState({
  title,
  body,
  ctaLabel,
  onAction,
}: TeachingEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-800 bg-neutral-950/60 px-6 py-10 text-center">
      <h2 className="font-display text-2xl uppercase tracking-tight text-white">
        {title}
      </h2>
      <p className="mt-2 max-w-md font-sans text-sm text-neutral-400">{body}</p>
      <button
        type="button"
        onClick={onAction}
        className="mt-5 rounded-lg bg-amber-400 px-4 py-2 font-sans text-sm font-semibold text-neutral-950 hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-amber-400"
      >
        {ctaLabel}
      </button>
    </div>
  );
}
