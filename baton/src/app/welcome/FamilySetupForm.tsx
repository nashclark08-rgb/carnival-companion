"use client";

import { useState } from "react";
import { ActionForm } from "@/components/ActionForm";
import { createFamily } from "@/app/actions/family";

type Child = { first_name: string; last_name: string; birth_year: string; gender: string };
const blank = (last = ""): Child => ({ first_name: "", last_name: last, birth_year: "", gender: "" });

export function FamilySetupForm({ defaultSurname }: { defaultSurname: string }) {
  const [children, setChildren] = useState<Child[]>([blank(defaultSurname)]);
  const set = (i: number, k: keyof Child, val: string) =>
    setChildren((cs) => cs.map((c, j) => (j === i ? { ...c, [k]: val } : c)));

  return (
    <ActionForm action={createFamily} className="card space-y-5">
      <h2 className="text-lg font-semibold">Set up your family</h2>
      <div>
        <label className="label" htmlFor="family_name">Family name</label>
        <input id="family_name" name="family_name" className="input" placeholder="e.g. Clark family" required maxLength={80} />
      </div>

      {children.map((c, i) => (
        <div key={i} className="space-y-3 rounded-xl border border-line p-3">
          <div className="flex items-center justify-between">
            <h3 className="font-medium">Child {i + 1}</h3>
            {children.length > 1 && (
              <button type="button" className="text-sm text-red-700" onClick={() => setChildren((cs) => cs.filter((_, j) => j !== i))}>
                Remove
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">First name</label>
              <input className="input" value={c.first_name} onChange={(e) => set(i, "first_name", e.target.value)} required maxLength={60} />
            </div>
            <div>
              <label className="label">Last name</label>
              <input className="input" value={c.last_name} onChange={(e) => set(i, "last_name", e.target.value)} required maxLength={60} />
            </div>
            <div>
              <label className="label">Birth year</label>
              <input className="input" inputMode="numeric" placeholder="2015" value={c.birth_year}
                onChange={(e) => set(i, "birth_year", e.target.value.replace(/\D/g, "").slice(0, 4))} required />
            </div>
            <div>
              <label className="label">Competes as</label>
              <select className="input" value={c.gender} onChange={(e) => set(i, "gender", e.target.value)} required>
                <option value="">Choose…</option>
                <option value="F">Girl</option>
                <option value="M">Boy</option>
                <option value="X">Other</option>
              </select>
            </div>
          </div>
        </div>
      ))}

      {children.length < 10 && (
        <button type="button" className="btn-secondary w-full"
          onClick={() => setChildren((cs) => [...cs, blank(cs[0]?.last_name ?? "")])}>
          + Add another child
        </button>
      )}

      <input type="hidden" name="children" value={JSON.stringify(children)} />
      <p className="text-xs text-muted">
        We only ask for what the club needs for meets: names, birth year and the category your child competes in.
        An admin approves your family once per season.
      </p>
      <button className="btn-primary w-full">Send to club for approval</button>
    </ActionForm>
  );
}
