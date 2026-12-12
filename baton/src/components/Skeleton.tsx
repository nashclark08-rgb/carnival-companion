/** Placeholder shown instantly while a page loads on slow mobile data. */
export function Skeleton() {
  return (
    <div className="animate-pulse space-y-4 motion-reduce:animate-none" aria-busy="true" aria-label="Loading">
      <div className="h-7 w-2/3 rounded-lg bg-line" />
      <div className="h-24 rounded-2xl bg-line/70" />
      <div className="h-20 rounded-2xl bg-line/70" />
      <div className="h-20 rounded-2xl bg-line/70" />
    </div>
  );
}
