import Link from "next/link";
import { redirect } from "next/navigation";
import { getViewer, isMasquerading } from "@/lib/viewer";
import { ClubTheme } from "@/components/ClubTheme";
import { ClubLogo } from "@/components/AppShell";

const NAV = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/families", label: "Families" },
  { href: "/admin/athletes", label: "Athletes" },
  { href: "/admin/team", label: "Admins" },
  { href: "/admin/seasons", label: "Seasons" },
  { href: "/admin/club", label: "Club" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const v = await getViewer();
  if (!v.isAdmin) redirect("/");
  if (isMasquerading(v)) redirect("/home");
  return (
    <ClubTheme club={v.club}>
      <header className="bg-brand text-on-brand">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3">
          <ClubLogo club={v.club} />
          <span className="truncate font-semibold">{v.club.name}</span>
          <span className="badge ml-1 bg-accent text-on-accent">Admin</span>
          <div className="ml-auto flex gap-3 text-sm">
            {v.view.kind === "parent" ? (
              <Link href="/home" className="hover:underline">My family</Link>
            ) : (
              <Link href="/welcome" className="hover:underline">Add my family</Link>
            )}
            <Link href="/settings" className="hover:underline">Settings</Link>
          </div>
        </div>
        <nav className="mx-auto flex max-w-4xl gap-1 overflow-x-auto px-2 pb-2">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium hover:bg-white/10">
              {n.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-4xl space-y-4 px-4 py-5">{children}</main>
    </ClubTheme>
  );
}
