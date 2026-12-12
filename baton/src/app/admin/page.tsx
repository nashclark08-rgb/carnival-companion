import Link from "next/link";
import { requireAdmin } from "@/lib/viewer";
import { createClient } from "@/lib/supabase/server";
import { loadFamilies } from "@/lib/admin-data";
import { PageTitle } from "@/components/AppShell";
import { FamilyApprovalButtons } from "./families/FamilyApprovalButtons";
import { startViewAs } from "@/app/actions/view-as";

export default async function AdminHome() {
  const v = await requireAdmin();
  const supabase = await createClient();
  const families = await loadFamilies(v);
  const { data: athletes } = await supabase
    .from("athletes").select("id, first_name, last_name, family_id").eq("club_id", v.club.id).order("first_name");
  const pending = families.filter((f) => f.status === "pending");
  const approved = families.filter((f) => f.status === "approved");
  const unlinked = (athletes ?? []).filter((a) => !a.family_id);

  return (
    <>
      <PageTitle>Dashboard</PageTitle>

      {!v.state.season_id && (
        <div className="card border-accent bg-accent-soft text-sm">
          <strong>No season is open today.</strong> Families can&apos;t be approved until you{" "}
          <Link href="/admin/seasons" className="font-semibold text-accent-ink underline">add a season</Link>.
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        <Stat n={pending.length} label="Waiting for approval" href="/admin/families" highlight={pending.length > 0} />
        <Stat n={approved.length} label="Approved families" href="/admin/families" />
        <Stat n={athletes?.length ?? 0} label={`Athletes${unlinked.length ? ` (${unlinked.length} not linked)` : ""}`} href="/admin/athletes" />
      </div>

      {pending.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Waiting for approval</h2>
          {pending.map((f) => (
            <div key={f.id} className="card flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium">{f.name}</p>
                <p className="text-sm text-muted">
                  {f.children.map((c) => `${c.first_name} (${c.birth_year})`).join(", ") || "No children listed"}
                  {" · "}{f.parents.map((p) => p.display_name || p.email).join(", ")}
                </p>
              </div>
              <FamilyApprovalButtons familyId={f.id} status={f.status} />
            </div>
          ))}
        </section>
      )}

      <section className="card space-y-3">
        <div>
          <h2 className="font-semibold">View as a parent or athlete</h2>
          <p className="text-sm text-muted">See Baton exactly as they do. Read-only; nothing is changed or sent.</p>
        </div>
        <form action={startViewAs} className="flex gap-2">
          <select name="target" className="input" required defaultValue="">
            <option value="" disabled>Choose…</option>
            <optgroup label="Families (parent view)">
              {families.map((f) => <option key={f.id} value={`family:${f.id}`}>{f.name}</option>)}
            </optgroup>
            <optgroup label="Athletes (athlete view)">
              {(athletes ?? []).map((a) => (
                <option key={a.id} value={`athlete:${a.id}`}>{a.first_name} {a.last_name}</option>
              ))}
            </optgroup>
          </select>
          <button className="btn-primary shrink-0">View</button>
        </form>
      </section>
    </>
  );
}

function Stat({ n, label, href, highlight }: { n: number; label: string; href: string; highlight?: boolean }) {
  return (
    <Link href={href} className={`card block ${highlight ? "border-accent bg-accent-soft" : ""}`}>
      <p className="text-3xl font-bold tabular-nums">{n}</p>
      <p className="text-xs text-muted">{label}</p>
    </Link>
  );
}
