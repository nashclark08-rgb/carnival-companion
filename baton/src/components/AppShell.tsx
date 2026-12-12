import type { Viewer } from "@/lib/viewer";
import { isMasquerading } from "@/lib/viewer";
import { ClubTheme } from "./ClubTheme";
import { MasqueradeBanner } from "./MasqueradeBanner";
import { TopBar } from "./TopBar";
import { BottomNav, type NavItem } from "./BottomNav";
export { ClubLogo } from "./ClubLogo";

/** Frame for parent and athlete screens: phone-first, bottom tabs. */
export function AppShell({ viewer, children }: { viewer: Viewer; children: React.ReactNode }) {
  const masq = isMasquerading(viewer);
  const nav: NavItem[] = [
    { href: "/home", label: "Home", icon: "home" },
    ...(viewer.view.kind === "parent" ? [{ href: "/family", label: "Family", icon: "family" } as NavItem] : []),
    ...(!masq ? [{ href: "/settings", label: "Settings", icon: "settings" } as NavItem] : []),
    ...(viewer.isAdmin && !masq ? [{ href: "/admin", label: "Admin", icon: "shield" } as NavItem] : []),
  ];
  return (
    <ClubTheme club={viewer.club}>
      <TopBar club={viewer.club} banner={<MasqueradeBanner viewer={viewer} />} />
      <Main>{children}</Main>
      <BottomNav items={nav} />
    </ClubTheme>
  );
}

/** Page body with room for the bottom tab bar and the home indicator. */
export function Main({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <main
      className={`mx-auto space-y-4 py-5 ${wide ? "max-w-4xl" : "max-w-2xl"}`}
      style={{
        paddingLeft: "max(1rem, env(safe-area-inset-left))",
        paddingRight: "max(1rem, env(safe-area-inset-right))",
        paddingBottom: "calc(5.5rem + env(safe-area-inset-bottom))",
      }}
    >
      {children}
    </main>
  );
}

export function PageTitle({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div>
      <h1 className="text-2xl font-bold leading-tight">{children}</h1>
      {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
    </div>
  );
}
