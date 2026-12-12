import { requireAdmin } from "@/lib/viewer";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/AppShell";
import { ActionForm } from "@/components/ActionForm";
import { cancelAdminInvite, inviteAdmin, removeAdmin } from "@/app/actions/admin";

export default async function Team() {
  const v = await requireAdmin();
  const supabase = await createClient();
  const [{ data: admins }, { data: invites }] = await Promise.all([
    supabase.from("club_admins").select("user_id, role, profiles(email, display_name)").eq("club_id", v.club.id),
    supabase.from("admin_invites").select("id, email").eq("club_id", v.club.id),
  ]);
  const isOwner = v.state.admin_role === "owner";

  return (
    <>
      <PageTitle sub="Co-admins can do everything except remove other admins.">Admins</PageTitle>
      <div className="card divide-y divide-line">
        {(admins ?? []).map((a) => {
          const p = a.profiles as unknown as { email: string; display_name: string | null } | null;
          return (
            <div key={a.user_id} className="flex items-center justify-between gap-2 py-2">
              <div>
                <p className="font-medium">{p?.display_name || p?.email}{a.user_id === v.userId && " (you)"}</p>
                <p className="text-sm text-muted">{a.role === "owner" ? "Owner" : "Co-admin"}{p?.display_name && ` · ${p.email}`}</p>
              </div>
              {isOwner && a.role !== "owner" && (
                <ActionForm action={removeAdmin} confirm="Remove this admin?">
                  <input type="hidden" name="user_id" value={a.user_id} />
                  <button className="inline-flex min-h-11 items-center px-1 text-sm text-red-700 underline">Remove</button>
                </ActionForm>
              )}
            </div>
          );
        })}
        {(invites ?? []).map((i) => (
          <div key={i.id} className="flex items-center justify-between py-2">
            <p className="text-muted">{i.email} <span className="text-sm">(invited, not signed in yet)</span></p>
            <ActionForm action={cancelAdminInvite}>
              <input type="hidden" name="id" value={i.id} />
              <button className="inline-flex min-h-11 items-center px-1 text-sm text-red-700 underline">Cancel</button>
            </ActionForm>
          </div>
        ))}
      </div>
      <ActionForm action={inviteAdmin} className="card space-y-2" resetOnSuccess>
        <label className="label" htmlFor="email">Add a co-admin</label>
        <div className="flex gap-2">
          <input id="email" name="email" type="email" required className="input" placeholder="Their email" />
          <button className="btn-primary shrink-0">Invite</button>
        </div>
        <p className="text-xs text-muted">They become an admin the next time they sign in to Baton with this email.</p>
      </ActionForm>
    </>
  );
}
