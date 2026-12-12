import Link from "next/link";
import { requireAdmin } from "@/lib/viewer";
import { PageTitle } from "@/components/AppShell";
import { signOut } from "@/app/actions/auth";

export default async function More() {
  const v = await requireAdmin();
  const links = [
    { href: "/admin/team", label: "Admins", sub: "Add or remove co-admins" },
    { href: "/admin/seasons", label: "Seasons", sub: "Open a season so families can be approved" },
    { href: "/admin/club", label: "Club", sub: "Logo, colours, athlete login age" },
    v.view.kind === "parent"
      ? { href: "/home", label: "My family", sub: "See Baton as a parent" }
      : { href: "/welcome", label: "Add my family", sub: "If your own children compete" },
    { href: "/settings", label: "Settings", sub: "Notifications, your name" },
  ];
  return (
    <>
      <PageTitle>More</PageTitle>
      <ul className="card divide-y divide-line p-0">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3">
              <span>
                <span className="block font-medium">{l.label}</span>
                <span className="block text-sm text-muted">{l.sub}</span>
              </span>
              <span aria-hidden className="text-xl text-muted">›</span>
            </Link>
          </li>
        ))}
      </ul>
      <form action={signOut}><button className="btn-secondary w-full">Sign out</button></form>
    </>
  );
}
