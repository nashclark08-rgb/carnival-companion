import type { Athlete } from "@/lib/types";
import { COMMON_EVENTS } from "@/lib/types";

/** Name, birth year and category fields, shared by family and admin forms. */
export function ChildFields({ a, showEvents }: { a?: Partial<Athlete>; showEvents?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label className="label">First name</label>
        <input name="first_name" defaultValue={a?.first_name} className="input" required maxLength={60} />
      </div>
      <div>
        <label className="label">Last name</label>
        <input name="last_name" defaultValue={a?.last_name} className="input" required maxLength={60} />
      </div>
      <div>
        <label className="label">Birth year</label>
        <input name="birth_year" defaultValue={a?.birth_year} className="input" inputMode="numeric" pattern="[0-9]{4}" required />
      </div>
      <div>
        <label className="label">Competes as</label>
        <select name="gender" defaultValue={a?.gender ?? ""} className="input" required>
          <option value="">Choose…</option>
          <option value="F">Girl</option>
          <option value="M">Boy</option>
          <option value="X">Other</option>
        </select>
      </div>
      {showEvents && (
        <div className="col-span-2">
          <label className="label">Usual events (comma separated)</label>
          <input name="usual_events" defaultValue={a?.usual_events?.join(", ")} className="input" list="common-events"
            placeholder="100m, Long jump, Discus" />
          <datalist id="common-events">
            {COMMON_EVENTS.map((e) => <option key={e} value={e} />)}
          </datalist>
        </div>
      )}
    </div>
  );
}
