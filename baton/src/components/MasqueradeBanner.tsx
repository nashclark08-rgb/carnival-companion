import type { Viewer } from "@/lib/viewer";
import { exitViewAs } from "@/app/actions/view-as";

/** Shown on every family/athlete screen while an admin is viewing as someone else. */
export function MasqueradeBanner({ viewer }: { viewer: Viewer }) {
  const v = viewer.view;
  if (v.kind === "none" || !v.masquerade) return null;
  const who = v.kind === "parent" ? `${v.familyName} (parent view)` : `${v.athleteName} (athlete view)`;
  return (
    <div className="flex items-center justify-between gap-3 bg-accent px-4 py-2 text-sm font-medium text-on-accent">
      <span>Viewing as {who}. Read-only.</span>
      <form action={exitViewAs}>
        <button className="min-h-11 rounded-lg bg-white/90 px-4 text-sm font-semibold">Exit</button>
      </form>
    </div>
  );
}
