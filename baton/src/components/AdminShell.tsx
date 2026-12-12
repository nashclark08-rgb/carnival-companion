import Link from "next/link";
import type { Club } from "@/lib/types";
import { ClubTheme } from "./ClubTheme";
import { TopBar } from "./TopBar";
import { BottomNav } from "./BottomNav";
import { Main } from "./AppShell";
import { Icon } from "./Icon";

export function AdminShell({ club, children }: { club: Club; children: React.ReactNode }) {
  return (
    <ClubTheme club={club}>
      <TopBar
        club={club}
        badge="Admin"
        right={
          <Link href="/settings" aria-label="Settings" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10">
            <Icon name="settings" className="h-5 w-5" />
          </Link>
        }
      />
      <Main wide>{children}</Main>
      <BottomNav
        items={[
          { href: "/admin", label: "Dashboard", icon: "grid", exact: true },
          { href: "/admin/families", label: "Families", icon: "family" },
          { href: "/admin/athletes", label: "Athletes", icon: "runner" },
          { href: "/admin/more", label: "More", icon: "more" },
        ]}
      />
    </ClubTheme>
  );
}
