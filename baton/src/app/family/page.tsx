import { redirect } from "next/navigation";
import { getViewer, isMasquerading } from "@/lib/viewer";
import { createClient } from "@/lib/supabase/server";
import { athletesInView } from "@/lib/data";
import { AppShell, PageTitle } from "@/components/AppShell";
import { AthleteCard } from "@/components/AthleteCard";
import { ActionForm } from "@/components/ActionForm";
import { ChildFields } from "@/components/ChildFields";
import {
  addChild, cancelPartnerInvite, invitePartner, inviteAthlete, removeChild,
  renameFamily, revokeAthleteLogin, updateChild,
} from "@/app/actions/family";

export default async function FamilyPage() {
  const v = await getViewer();
  if (v.view.kind !== "parent") redirect("/");
  const familyId = v.view.familyId;
  const readOnly = isMasquerading(v);
  const supabase = await createClient();

  const athletes = await athletesInView(v);
  const ids = athletes.map((a) => a.id);
  const [{ data: members }, { data: invites }, { data: logins }, { data: athleteInvites }] = await Promise.all([
    supabase.from("family_members").select("user_id, profiles(email, display_name)").eq("family_id", familyId),
    supabase.from("family_invites").select("id, email").eq("family_id", familyId),
    supabase.from("athlete_accounts").select("athlete_id, profiles(email)").in("athlete_id", ids),
    supabase.from("athlete_invites").select("athlete_id, email").in("athlete_id", ids),
  ]);
  const loginFor = new Map((logins ?? []).map((l) => [l.athlete_id, (l.profiles as unknown as { email: string } | null)?.email]));
  const inviteFor = new Map((athleteInvites ?? []).map((i) => [i.athlete_id, i.email]));
  const thisYear = new Date().getFullYear();

  return (
    <AppShell viewer={v}>
      <PageTitle sub={readOnly ? "Read-only while viewing as this family" : undefined}>{v.view.familyName}</PageTitle>

      {!readOnly && (
        <ActionForm action={renameFamily} className="card flex items-end gap-2">
          <div className="flex-1">
            <label className="label" htmlFor="family_name">Family name</label>
            <input id="family_name" name="family_name" defaultValue={v.view.familyName} className="input" required maxLength={80} />
          </div>
          <button className="btn-secondary">Save</button>
        </ActionForm>
      )}

      <h2 className="pt-2 text-lg font-semibold">Children</h2>
      {athletes.map((a) => {
        const login = loginFor.get(a.id);
        const pendingInvite = inviteFor.get(a.id);
        const oldEnough = thisYear - a.birth_year >= v.club.athlete_login_min_age;
        return (
          <AthleteCard key={a.id} a={a}>
            {!readOnly && (
              <details className="pt-1">
                <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-accent-ink">Edit details</summary>
                <ActionForm action={updateChild} className="mt-3 space-y-3">
                  <input type="hidden" name="id" value={a.id} />
                  <ChildFields a={a} showEvents />
                  <p className="text-xs text-muted">Age group and registration number are managed by the club.</p>
                  <button className="btn-primary">Save</button>
                </ActionForm>
                <ActionForm action={removeChild} className="mt-2" confirm={`Remove ${a.first_name} from your family?`}>
                  <input type="hidden" name="id" value={a.id} />
                  <button className="btn-danger">Remove {a.first_name}</button>
                </ActionForm>
              </details>
            )}
            <div className="border-t border-line pt-2 text-sm">
              <span className="font-medium">Own login: </span>
              {login ? (
                <>
                  <span>{login}</span>
                  {!readOnly && (
                    <ActionForm action={revokeAthleteLogin} className="inline" confirm={`Remove ${a.first_name}'s login?`}>
                      <input type="hidden" name="athlete_id" value={a.id} />
                      <button className="ml-2 inline-flex min-h-11 items-center px-1 text-red-700 underline">Remove</button>
                    </ActionForm>
                  )}
                </>
              ) : pendingInvite ? (
                <>
                  <span>invited {pendingInvite} (waiting for first sign-in)</span>
                  {!readOnly && (
                    <ActionForm action={revokeAthleteLogin} className="inline">
                      <input type="hidden" name="athlete_id" value={a.id} />
                      <button className="ml-2 inline-flex min-h-11 items-center px-1 text-red-700 underline">Cancel</button>
                    </ActionForm>
                  )}
                </>
              ) : !oldEnough ? (
                <span className="text-muted">available from age {v.club.athlete_login_min_age}</span>
              ) : readOnly ? (
                <span className="text-muted">none</span>
              ) : (
                <ActionForm action={inviteAthlete} className="mt-2 flex gap-2" resetOnSuccess>
                  <input type="hidden" name="athlete_id" value={a.id} />
                  <input name="email" type="email" required placeholder={`${a.first_name}'s email`} className="input" />
                  <button className="btn-secondary shrink-0">Invite</button>
                </ActionForm>
              )}
            </div>
          </AthleteCard>
        );
      })}

      {!readOnly && athletes.length < 10 && (
        <details className="card">
          <summary className="flex min-h-11 cursor-pointer items-center font-medium">+ Add a child</summary>
          <ActionForm action={addChild} className="mt-3 space-y-3" resetOnSuccess>
            <ChildFields />
            <button className="btn-primary">Add child</button>
          </ActionForm>
        </details>
      )}

      <h2 className="pt-2 text-lg font-semibold">Parents and carers</h2>
      <div className="card space-y-2 text-sm">
        {(members ?? []).map((m) => {
          const p = m.profiles as unknown as { email: string; display_name: string | null } | null;
          return <p key={m.user_id}>{p?.display_name || p?.email}{m.user_id === v.userId && " (you)"}</p>;
        })}
        {(invites ?? []).map((i) => (
          <div key={i.id} className="flex items-center justify-between">
            <span className="text-muted">{i.email} (invited)</span>
            {!readOnly && (
              <ActionForm action={cancelPartnerInvite}>
                <input type="hidden" name="id" value={i.id} />
                <button className="inline-flex min-h-11 items-center px-1 text-red-700 underline">Cancel</button>
              </ActionForm>
            )}
          </div>
        ))}
        {!readOnly && (
          <ActionForm action={invitePartner} className="flex gap-2 pt-2" resetOnSuccess>
            <input name="email" type="email" required placeholder="Partner or carer's email" className="input" />
            <button className="btn-secondary shrink-0">Invite</button>
          </ActionForm>
        )}
      </div>
    </AppShell>
  );
}
