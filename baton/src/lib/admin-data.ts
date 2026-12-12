import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Viewer } from "@/lib/viewer";
import type { ApprovalStatus, Athlete } from "@/lib/types";

export type FamilyRow = {
  id: string;
  name: string;
  created_at: string;
  status: ApprovalStatus | null;
  parents: { email: string; display_name: string | null }[];
  children: Athlete[];
};

/** All families in the admin's club with this season's approval status. */
export async function loadFamilies(v: Viewer): Promise<FamilyRow[]> {
  const supabase = await createClient();
  const [{ data: fams }, { data: approvals }, { data: members }, { data: athletes }] = await Promise.all([
    supabase.from("families").select("id, name, created_at").eq("club_id", v.club.id).order("name"),
    v.state.season_id
      ? supabase.from("family_season_approvals").select("family_id, status").eq("season_id", v.state.season_id)
      : Promise.resolve({ data: [] as { family_id: string; status: ApprovalStatus }[] }),
    supabase.from("family_members").select("family_id, profiles(email, display_name)").eq("club_id", v.club.id),
    supabase.from("athletes").select("*").eq("club_id", v.club.id).order("first_name"),
  ]);
  const status = new Map((approvals ?? []).map((a) => [a.family_id, a.status as ApprovalStatus]));
  return (fams ?? []).map((f) => ({
    ...f,
    status: status.get(f.id) ?? null,
    parents: (members ?? [])
      .filter((m) => m.family_id === f.id)
      .map((m) => m.profiles as unknown as { email: string; display_name: string | null })
      .filter(Boolean),
    children: ((athletes ?? []) as Athlete[]).filter((a) => a.family_id === f.id),
  }));
}
