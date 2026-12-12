import type { Club } from "@/lib/types";
import { themeVars } from "@/lib/color";

/** Applies the club's colours to everything inside it. */
export function ClubTheme({ club, children }: { club: Club; children: React.ReactNode }) {
  return (
    <div style={themeVars(club.brand_primary, club.brand_accent) as React.CSSProperties} className="min-h-dvh">
      {children}
    </div>
  );
}
