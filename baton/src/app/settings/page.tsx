import { redirect } from "next/navigation";
import { getViewer, isMasquerading } from "@/lib/viewer";
import { createClient } from "@/lib/supabase/server";
import { AppShell, PageTitle } from "@/components/AppShell";
import { AdminShell } from "@/components/AdminShell";
import { ClubTheme } from "@/components/ClubTheme";
import { ActionForm } from "@/components/ActionForm";
import { PushToggle } from "@/components/PushToggle";
import { signOut } from "@/app/actions/auth";
import { updateDisplayName } from "@/app/actions/family";

export default async function Settings() {
  const v = await getViewer();
  if (isMasquerading(v)) redirect("/home");
  const supabase = await createClient();
  const { data: me } = await supabase.from("profiles").select("display_name").eq("user_id", v.userId).single();
  const content = (
    <>
      <PageTitle sub={v.email}>Settings</PageTitle>
      <section className="card space-y-2">
        <h2 className="font-semibold">Notifications</h2>
        <PushToggle />
      </section>
      <ActionForm action={updateDisplayName} className="card space-y-2">
        <label className="label" htmlFor="display_name">Your name (shown to club admins)</label>
        <input id="display_name" name="display_name" defaultValue={me?.display_name ?? ""} className="input" maxLength={80} />
        <button className="btn-secondary">Save</button>
      </ActionForm>
      <form action={signOut}><button className="btn-secondary w-full">Sign out</button></form>
    </>
  );
  if (v.view.kind === "none") {
    if (v.isAdmin) return <AdminShell club={v.club}>{content}</AdminShell>;
    return <ClubTheme club={v.club}><main className="safe mx-auto max-w-2xl space-y-4 py-5">{content}</main></ClubTheme>;
  }
  return <AppShell viewer={v}>{content}</AppShell>;
}
