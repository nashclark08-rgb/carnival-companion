import { requireAdmin } from "@/lib/viewer";
import { createClient } from "@/lib/supabase/server";
import type { Athlete } from "@/lib/types";
import { GENDER_LABEL } from "@/lib/types";
import { PageTitle } from "@/components/AppShell";
import { ViewAsButton } from "@/components/ViewAsButton";
import { AthleteForm } from "./AthleteForm";

export default async function Athletes() {
  const v = await requireAdmin();
  const supabase = await createClient();
  const [{ data: athletes }, { data: families }] = await Promise.all([
    supabase.from("athletes").select("*").eq("club_id", v.club.id).order("last_name").order("first_name"),
    supabase.from("families").select("id, name").eq("club_id", v.club.id).order("name"),
  ]);
  const famName = new Map((families ?? []).map((f) => [f.id, f.name]));
  const list = (athletes ?? []) as Athlete[];

  return (
    <>
      <PageTitle sub="The club's athlete register. Add athletes before their family signs up, then link them to the family.">
        Athletes ({list.length})
      </PageTitle>

      <details className="card">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold">+ Add an athlete</summary>
        <div className="mt-3"><AthleteForm families={families ?? []} /></div>
      </details>

      <div className="space-y-2">
        {list.map((a) => (
          <details key={a.id} className="card">
            <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-medium">{a.first_name} {a.last_name}</span>
              {a.age_group && <span className="badge bg-accent text-on-accent">{a.age_group}</span>}
              <span className="text-sm text-muted">
                {GENDER_LABEL[a.gender]} · {a.birth_year}
                {a.registration_number && ` · Reg. ${a.registration_number}`}
              </span>
              <span className={`ml-auto text-sm ${a.family_id ? "text-muted" : "font-medium text-amber-800"}`}>
                {a.family_id ? famName.get(a.family_id) : "Not linked to a family"}
              </span>
            </summary>
            <div className="mt-3 space-y-3 border-t border-line pt-3">
              {a.usual_events.length > 0 && (
                <p className="text-sm"><span className="text-muted">Usual events:</span> {a.usual_events.join(", ")}</p>
              )}
              <ViewAsButton target={`athlete:${a.id}`} label="View as this athlete" />
              <AthleteForm a={a} families={families ?? []} />
            </div>
          </details>
        ))}
      </div>
    </>
  );
}
