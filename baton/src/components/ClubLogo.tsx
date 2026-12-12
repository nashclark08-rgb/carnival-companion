import type { Club } from "@/lib/types";

export function ClubLogo({ club, size = 32 }: { club: Club; size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={club.logo_url || "/club-logo.png"}
      alt=""
      width={size}
      height={size}
      className="shrink-0 rounded-full bg-white object-cover"
      style={{ width: size, height: size }}
    />
  );
}
