import { redirect } from "next/navigation";
import { getViewer } from "@/lib/viewer";
import { ClubTheme } from "@/components/ClubTheme";
import { ClubLogo } from "@/components/AppShell";
import { FamilySetupForm } from "./FamilySetupForm";
import { signOut } from "@/app/actions/auth";

export default async function Welcome() {
  const v = await getViewer();
  // Admins without a family may set one up too (most team managers are parents).
  if (v.state.family_id || v.state.athlete_id) redirect("/");
  return (
    <ClubTheme club={v.club}>
      <main className="safe mx-auto max-w-lg space-y-5">
        <div className="flex items-center gap-3">
          <ClubLogo club={v.club} size={56} />
          <div>
            <h1 className="text-2xl font-bold">Welcome to Baton</h1>
            <p className="text-sm text-muted">{v.club.name}</p>
          </div>
        </div>
        <div className="card space-y-2 text-sm">
          <p><strong>Second parent or carer?</strong> Ask the parent who set up your family to invite {v.email}, then sign in again.</p>
          <p><strong>Athlete?</strong> Ask a parent to give you your own login from their Family page.</p>
        </div>
        <FamilySetupForm defaultSurname="" />
        <form action={signOut}>
          <button className="inline-flex min-h-11 items-center px-1 text-sm text-muted underline">Sign out ({v.email})</button>
        </form>
      </main>
    </ClubTheme>
  );
}
