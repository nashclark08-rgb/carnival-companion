import Link from "next/link";
import type { Viewer } from "@/lib/viewer";
import { isMasquerading } from "@/lib/viewer";
import { ClubTheme } from "./ClubTheme";
import { MasqueradeBanner } from "./MasqueradeBanner";

/** Frame for parent and athlete screens. */
export function AppShell({ viewer, children }: { viewer: Viewer; children: React.ReactNode }) {
  const masq = isMasquerading(viewer);
  const nav = [
    { href: "/home", label: "Home" },
    ...(viewer.view.kind === "parent" ? [{ href: "/family", label: "Family" }] : []),
    ...(!masq ? [{ href: "/settings", label: "Settings" }] : []),
    ...(viewer.isAdmin && !masq ? [{ href: "/admin", label: "Admin" }] : []),
  ];
  return (
    <ClubTheme club={viewer.club}>
      <MasqueradeBanner viewer={viewer} />
      <header className="bg-brand text-on-brand">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <ClubLogo club={viewer.club} />
          <span className="truncate font-semibold">{viewer.club.name}</span>
        </div>
        <nav className="mx-auto flex max-w-2xl gap-1 px-2 pb-2">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-lg px-3 py-1.5 text-sm font-medium hover:bg-white/10">
              {n.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-5">{children}</main>
    </ClubTheme>
  );
}

export function ClubLogo({ club, size = 32 }: { club: Viewer["club"]; size?: number }) {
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

export function PageTitle({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div>
      <h1 className="text-2xl font-bold">{children}</h1>
      {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
    </div>
  );
}
