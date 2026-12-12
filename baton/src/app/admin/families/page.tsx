import { requireAdmin } from "@/lib/viewer";
import { loadFamilies } from "@/lib/admin-data";
import { PageTitle } from "@/components/AppShell";
import { ActionForm } from "@/components/ActionForm";
import { ViewAsButton } from "@/components/ViewAsButton";
import { FamilyApprovalButtons } from "./FamilyApprovalButtons";
import { deleteFamily } from "@/app/actions/admin";

const BADGE = {
  approved: "bg-green-100 text-green-800",
  pending: "bg-amber-100 text-amber-900",
  rejected: "bg-red-100 text-red-800",
} as const;

export default async function Families() {
  const v = await requireAdmin();
  const families = await loadFamilies(v);
  const order = { pending: 0, null: 1, rejected: 2, approved: 3 } as Record<string, number>;
  families.sort((a, b) => order[String(a.status)] - order[String(b.status)] || a.name.localeCompare(b.name));

  return (
    <>
      <PageTitle sub="Approve each family once per season. Approved families can join meets with the meet code.">
        Families
      </PageTitle>
      {families.length === 0 && <p className="text-sm text-muted">No families have signed up yet.</p>}
      {families.map((f) => (
        <div key={f.id} className="card space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-semibold">{f.name}</h2>
                <span className={`badge ${f.status ? BADGE[f.status] : "bg-surface text-muted"}`}>
                  {f.status ?? "not requested this season"}
                </span>
              </div>
              <p className="text-sm text-muted">{f.parents.map((p) => p.display_name ? `${p.display_name} (${p.email})` : p.email).join(", ")}</p>
            </div>
            <ViewAsButton target={`family:${f.id}`} />
          </div>
          <ul className="text-sm">
            {f.children.map((c) => (
              <li key={c.id}>
                {c.first_name} {c.last_name} · {c.birth_year}{c.age_group && ` · ${c.age_group}`}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <FamilyApprovalButtons familyId={f.id} status={f.status} />
            <ActionForm action={deleteFamily} confirm={`Delete ${f.name}? Their children stay in the athlete register, unlinked.`}>
              <input type="hidden" name="family_id" value={f.id} />
              <button className="inline-flex min-h-11 items-center px-1 text-sm text-red-700 underline">Delete family</button>
            </ActionForm>
          </div>
        </div>
      ))}
    </>
  );
}
