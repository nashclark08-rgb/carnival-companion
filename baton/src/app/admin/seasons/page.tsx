import { requireAdmin } from "@/lib/viewer";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/AppShell";
import { ActionForm } from "@/components/ActionForm";
import { addSeason, deleteSeason } from "@/app/actions/admin";

const fmt = (d: string) =>
  new Date(d + "T00:00:00").toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });

export default async function Seasons() {
  const v = await requireAdmin();
  const supabase = await createClient();
  const { data: seasons } = await supabase
    .from("seasons").select("*").eq("club_id", v.club.id).order("starts_on", { ascending: false });

  return (
    <>
      <PageTitle sub="Families are approved once per season. When a new season starts, every family asks again on their next sign-in.">
        Seasons
      </PageTitle>
      <div className="card divide-y divide-line">
        {(seasons ?? []).length === 0 && <p className="py-2 text-sm text-muted">No seasons yet.</p>}
        {(seasons ?? []).map((s) => (
          <div key={s.id} className="flex items-center justify-between py-2">
            <div>
              <p className="font-medium">
                {s.name}{" "}
                {s.id === v.state.season_id && <span className="badge bg-green-100 text-green-800">Current</span>}
              </p>
              <p className="text-sm text-muted">{fmt(s.starts_on)} to {fmt(s.ends_on)}</p>
            </div>
            <ActionForm action={deleteSeason} confirm={`Delete ${s.name}? Its family approvals are deleted too.`}>
              <input type="hidden" name="id" value={s.id} />
              <button className="inline-flex min-h-11 items-center px-1 text-sm text-red-700 underline">Delete</button>
            </ActionForm>
          </div>
        ))}
      </div>
      <ActionForm action={addSeason} className="card space-y-3" resetOnSuccess>
        <h2 className="font-semibold">Add a season</h2>
        <div>
          <label className="label" htmlFor="name">Name</label>
          <input id="name" name="name" className="input" placeholder="2026/27" required maxLength={60} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="starts_on">Starts</label>
            <input id="starts_on" name="starts_on" type="date" className="input" required />
          </div>
          <div>
            <label className="label" htmlFor="ends_on">Ends</label>
            <input id="ends_on" name="ends_on" type="date" className="input" required />
          </div>
        </div>
        <button className="btn-primary">Add season</button>
      </ActionForm>
    </>
  );
}
