import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Club, MyState } from "@/lib/types";

export const VIEW_AS_COOKIE = "baton_view_as";

/**
 * Whose screens are being shown.
 * - admin: the admin portal.
 * - parent: a family's view (own family, or masquerade).
 * - athlete: one athlete's view (own login, or masquerade).
 * masquerade = an admin viewing as someone else: read-only.
 */
export type View =
  | { kind: "parent"; familyId: string; familyName: string; masquerade: boolean }
  | { kind: "athlete"; athleteId: string; athleteName: string; familyId: string | null; masquerade: boolean }
  | { kind: "none" };

export type Viewer = {
  userId: string;
  email: string;
  club: Club;
  state: MyState;
  isAdmin: boolean;
  view: View;
};

/** The signed-in user, their club role and what they are viewing. Once per request. */
export const getViewer = cache(async (): Promise<Viewer> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");

  const slug = process.env.NEXT_PUBLIC_CLUB_SLUG ?? "helensburgh";
  const { data: club } = await supabase.from("clubs").select("*").eq("slug", slug).single<Club>();
  if (!club) throw new Error(`Club "${slug}" not found. Run supabase/seed.sql.`);

  const { data: state, error } = await supabase.rpc("my_state", { p_club: club.id });
  if (error) throw error;
  const s = state as MyState;
  const isAdmin = s.role === "admin";

  let view: View = { kind: "none" };
  const viewAs = isAdmin ? (await cookies()).get(VIEW_AS_COOKIE)?.value : undefined;

  if (viewAs) {
    // RLS only returns rows from the admin's own club, so a forged cookie
    // naming another club's family simply finds nothing.
    const [kind, id] = viewAs.split(":");
    if (kind === "family" && id) {
      const { data: fam } = await supabase.from("families").select("id, name").eq("id", id).maybeSingle();
      if (fam) view = { kind: "parent", familyId: fam.id, familyName: fam.name, masquerade: true };
    } else if (kind === "athlete" && id) {
      const { data: a } = await supabase
        .from("athletes").select("id, first_name, last_name, family_id").eq("id", id).maybeSingle();
      if (a) view = {
        kind: "athlete", athleteId: a.id, athleteName: `${a.first_name} ${a.last_name}`,
        familyId: a.family_id, masquerade: true,
      };
    }
  }

  if (view.kind === "none") {
    if (s.role === "athlete" && s.athlete_id) {
      const { data: a } = await supabase
        .from("athletes").select("first_name, last_name").eq("id", s.athlete_id).single();
      view = {
        kind: "athlete", athleteId: s.athlete_id,
        athleteName: a ? `${a.first_name} ${a.last_name}` : "", familyId: s.family_id, masquerade: false,
      };
    } else if (s.family_id) {
      view = { kind: "parent", familyId: s.family_id, familyName: s.family_name ?? "", masquerade: false };
    }
  }

  return {
    userId,
    email: (claims.claims.email as string | undefined) ?? "",
    club,
    state: s,
    isAdmin,
    view,
  };
});

export async function requireAdmin(): Promise<Viewer> {
  const v = await getViewer();
  if (!v.isAdmin) redirect("/");
  return v;
}

export function isMasquerading(v: Viewer) {
  return v.view.kind !== "none" && v.view.masquerade;
}

/** Call at the top of every server action that changes data on a family's behalf. */
export async function assertCanAct(): Promise<Viewer> {
  const v = await getViewer();
  if (isMasquerading(v)) {
    throw new Error("You're viewing as someone else. Exit view-as mode to make changes.");
  }
  return v;
}
