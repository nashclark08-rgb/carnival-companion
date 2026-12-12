import type { Athlete } from "@/lib/types";
import { GENDER_LABEL } from "@/lib/types";

export function AthleteCard({ a, children }: { a: Athlete; children?: React.ReactNode }) {
  return (
    <div className="card space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold">{a.first_name} {a.last_name}</h3>
          <p className="text-sm text-muted">
            {GENDER_LABEL[a.gender]} · born {a.birth_year}
            {a.registration_number && <> · <span className="whitespace-nowrap">Reg. {a.registration_number}</span></>}
          </p>
        </div>
        {a.age_group && <span className="badge bg-accent text-on-accent">{a.age_group}</span>}
      </div>
      {a.usual_events.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {a.usual_events.map((e) => (
            <span key={e} className="badge bg-accent-soft text-ink">{e}</span>
          ))}
        </div>
      )}
      {children}
    </div>
  );
}
