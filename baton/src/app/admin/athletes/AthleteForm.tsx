import type { Athlete } from "@/lib/types";
import { ActionForm } from "@/components/ActionForm";
import { ChildFields } from "@/components/ChildFields";
import { adminDeleteAthlete, adminSaveAthlete } from "@/app/actions/admin";

/** Admin add/edit form: basic details plus athletics details and family link. */
export function AthleteForm({ a, families }: { a?: Athlete; families: { id: string; name: string }[] }) {
  return (
    <div className="space-y-2">
      <ActionForm action={adminSaveAthlete} className="space-y-3" resetOnSuccess={!a}>
        {a && <input type="hidden" name="id" value={a.id} />}
        <ChildFields a={a} showEvents />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Age group</label>
            <input name="age_group" defaultValue={a?.age_group ?? ""} className="input" placeholder="e.g. U13" maxLength={20} />
          </div>
          <div>
            <label className="label">Registration no.</label>
            <input name="registration_number" defaultValue={a?.registration_number ?? ""} className="input" maxLength={30} />
          </div>
          <div className="col-span-2">
            <label className="label">Family</label>
            <select name="family_id" defaultValue={a?.family_id ?? ""} className="input">
              <option value="">Not linked yet</option>
              {families.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </div>
        </div>
        <button className="btn-primary">{a ? "Save" : "Add athlete"}</button>
      </ActionForm>
      {a && (
        <ActionForm action={adminDeleteAthlete} confirm={`Delete ${a.first_name} ${a.last_name} from the club?`}>
          <input type="hidden" name="id" value={a.id} />
          <button className="inline-flex min-h-11 items-center px-1 text-sm text-red-700 underline">Delete athlete</button>
        </ActionForm>
      )}
    </div>
  );
}
