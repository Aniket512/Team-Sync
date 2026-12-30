/** Small content-area spinner. Never used to replace the sidebar. */
export function PageLoader() {
  return (
    <div className="flex h-full min-h-[12rem] items-center justify-center p-8">
      <div
        className="h-6 w-6 animate-spin rounded-full border-2 border-default-200 border-t-orange-500"
        aria-label="Loading"
      />
    </div>
  );
}

/** Placeholder blocks shown while a list page has no cached data yet. */
export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="grid gap-3 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-28 animate-pulse rounded-xl bg-default-100 dark:bg-default-50/10"
        />
      ))}
    </div>
  );
}
