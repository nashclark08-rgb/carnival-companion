import { redirect } from "next/navigation";
import { getViewer } from "@/lib/viewer";
import { createClient } from "@/lib/supabase/server";
import { ClubTheme } from "@/components/ClubTheme";
import { ClubLogo } from "@/components/AppShell";
import { signOut } from "@/app/actions/auth";

export default async function Pending() {
  const v = await getViewer();
  if (v.isAdmin || v.state.approval === "approved") redirect("/");
  if (!v.state.role) redirect("/welcome");
  if (v.state.approval === null && v.state.season_id) {
    // A new season has started since this family last signed in: ask again.
    await (await createClient()).rpc("accept_invites");
    redirect("/pending");
  }
  const rejected = v.state.approval === "rejected";
  return (
    <ClubTheme club={v.club}>
      <main className="safe mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center space-y-5 text-center">
        <ClubLogo club={v.club} size={80} />
        <h1 className="text-2xl font-bold">
          {rejected ? "Not approved this season" : !v.state.season_id ? "Season not open yet" : "Waiting for approval"}
        </h1>
        <p className="text-muted">
          {rejected
            ? `The club hasn't approved ${v.state.family_name ?? "your family"} for this season. Please contact the team manager.`
            : !v.state.season_id
              ? "The club hasn't opened the new season in Baton yet. You'll get access once it does and your family is approved."
              : `Thanks. A club admin will approve ${v.state.family_name ?? "your family"} shortly. Sign in again later to check.`}
        </p>
        {v.state.role === "parent" && (
          <a href="/family" className="btn-secondary">Check your family details</a>
        )}
        <form action={signOut}><button className="inline-flex min-h-11 items-center px-1 text-sm text-muted underline">Sign out</button></form>
      </main>
    </ClubTheme>
  );
}
