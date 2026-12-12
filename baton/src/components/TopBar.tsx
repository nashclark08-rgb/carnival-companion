import type { Club } from "@/lib/types";
import { ClubLogo } from "./ClubLogo";

/** Sticky black header that extends under the status bar / notch. */
export function TopBar({ club, right, badge, banner }: { club: Club; right?: React.ReactNode; badge?: string; banner?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-20 bg-brand text-on-brand" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      {banner}
      <div
        className="mx-auto flex h-14 max-w-4xl items-center gap-3"
        style={{
          paddingLeft: "max(1rem, env(safe-area-inset-left))",
          paddingRight: "max(1rem, env(safe-area-inset-right))",
        }}
      >
        <ClubLogo club={club} />
        <span className="min-w-0 truncate font-semibold">
          <span className="sm:hidden">{club.short_name || club.name}</span>
          <span className="hidden sm:inline">{club.name}</span>
        </span>
        {badge && <span className="badge shrink-0 bg-accent text-on-accent">{badge}</span>}
        {right && <div className="ml-auto shrink-0">{right}</div>}
      </div>
    </header>
  );
}
