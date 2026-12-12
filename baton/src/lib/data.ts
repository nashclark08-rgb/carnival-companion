import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getViewer, isMasquerading, type Viewer } from "@/lib/viewer";
import type { Athlete } from "@/lib/types";

/** A family/athlete screen: requires an approved family, or an admin (own family or view-as). */
export async function requireMemberView(): Promise<Viewer> {
  const v = await getViewer();
  if (v.view.kind === "none") redirect(v.isAdmin ? "/admin" : "/");
  if (!v.isAdmin && !isMasquerading(v) && v.state.approval !== "approved") redirect("/pending");
  return v;
}

/** Athletes visible on the current view: the family's children, or the one athlete. */
export async function athletesInView(v: Viewer): Promise<Athlete[]> {
  const supabase = await createClient();
  const q = supabase.from("athletes").select("*").order("birth_year").order("first_name");
  if (v.view.kind === "parent") return ((await q.eq("family_id", v.view.familyId)).data ?? []) as Athlete[];
  if (v.view.kind === "athlete") return ((await q.eq("id", v.view.athleteId)).data ?? []) as Athlete[];
  return [];
}
