import type { ReactNode } from 'react';

interface SurfaceTableProps {
  caption: string;
  children: ReactNode;
  /** Set when the table has no rows so the empty state is announced. */
  empty?: boolean;
}

/**
 * Responsive table shell used by the review queue. On narrow viewports the
 * caller switches to cards; this wrapper owns the wider-table surface only.
 */
export default function SurfaceTable({
  caption,
  children,
  empty = false,
}: SurfaceTableProps) {
  return (
    <div
      className="hidden overflow-x-auto rounded-xl border border-ink-200 bg-white shadow-sm dark:border-white/10 dark:bg-ink-900 sm:block"
      tabIndex={0}
      role="region"
      aria-label={caption}
    >
      <table className="w-full min-w-[46rem] border-collapse text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
      {empty ? <span className="sr-only">{caption}: no rows</span> : null}
    </div>
  );
}
