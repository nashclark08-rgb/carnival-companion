"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { assertCanAct, getViewer } from "@/lib/viewer";
import { attempt, check, parseEvents, type ActionResult } from "@/lib/action";

type ChildInput = { first_name: string; last_name: string; birth_year: number; gender: string };

function str(form: FormData, key: string, max = 80): string {
  const v = String(form.get(key) ?? "").trim();
  if (v.length > max) throw new Error(`${key.replace("_", " ")} is too long`);
  return v;
}

function parseChild(c: Partial<Record<keyof ChildInput, unknown>>): ChildInput {
  const first_name = String(c.first_name ?? "").trim();
  const last_name = String(c.last_name ?? "").trim();
  const birth_year = Number(c.birth_year);
  const gender = String(c.gender ?? "");
  const thisYear = new Date().getFullYear();
  if (!first_name || !last_name) throw new Error("Each child needs a first and last name");
  if (!Number.isInteger(birth_year) || birth_year < thisYear - 25 || birth_year > thisYear - 3) {
    throw new Error(`Birth year for ${first_name} doesn't look right`);
  }
  if (!["F", "M", "X"].includes(gender)) throw new Error(`Choose girl or boy for ${first_name}`);
  return { first_name, last_name, birth_year, gender };
}


/** New parent sets up their family and children. */
export async function createFamily(_: ActionResult, form: FormData): Promise<ActionResult> {
  const res = await attempt(async () => {
    const v = await getViewer();
    const name = str(form, "family_name");
    if (!name) throw new Error("Enter a family name, e.g. Clark family");
    const children = (JSON.parse(String(form.get("children") ?? "[]")) as unknown[]).map((c) =>
      parseChild(c as Record<string, unknown>),
    );
    if (children.length === 0) throw new Error("Add at least one child");
    const supabase = await createClient();
    check(await supabase.rpc("create_family", { p_club: v.club.id, p_name: name, p_children: children }));
  });
  if (res?.error) return res;
  redirect("/");
}

export async function addChild(_: ActionResult, form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const v = await assertCanAct();
    if (v.view.kind !== "parent") throw new Error("Only parents can add children");
    const child = parseChild(Object.fromEntries(form) as Record<string, unknown>);
    const supabase = await createClient();
    check(await supabase.from("athletes").insert({
      ...child, club_id: v.club.id, family_id: v.view.familyId, created_by: v.userId,
    }));
    revalidatePath("/family");
    return `${child.first_name} added`;
  });
}

export async function updateChild(_: ActionResult, form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    await assertCanAct();
    const id = str(form, "id");
    const child = parseChild(Object.fromEntries(form) as Record<string, unknown>);
    const supabase = await createClient();
    check(await supabase.from("athletes").update({
      ...child, usual_events: parseEvents(String(form.get("usual_events") ?? "")),
    }).eq("id", id));
    revalidatePath("/family");
    revalidatePath("/home");
  });
}

export async function removeChild(_: ActionResult, form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    await assertCanAct();
    const supabase = await createClient();
    check(await supabase.from("athletes").delete().eq("id", str(form, "id")));
    revalidatePath("/family");
    return "Removed";
  });
}

export async function renameFamily(_: ActionResult, form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const v = await assertCanAct();
    if (v.view.kind !== "parent") throw new Error("Not a parent");
    const name = str(form, "family_name");
    if (!name) throw new Error("Enter a name");
    const supabase = await createClient();
    check(await supabase.from("families").update({ name }).eq("id", v.view.familyId));
    revalidatePath("/family");
  });
}

/** Invite a second parent/carer into the family. */
export async function invitePartner(_: ActionResult, form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const v = await assertCanAct();
    if (v.view.kind !== "parent") throw new Error("Not a parent");
    const email = str(form, "email", 200).toLowerCase();
    if (!email.includes("@")) throw new Error("Enter an email address");
    const supabase = await createClient();
    check(await supabase.from("family_invites").insert({
      family_id: v.view.familyId, email, invited_by: v.userId,
    }));
    revalidatePath("/family");
    return `Invited. Ask them to sign in to Baton with ${email}.`;
  });
}

export async function cancelPartnerInvite(_: ActionResult, form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    await assertCanAct();
    const supabase = await createClient();
    check(await supabase.from("family_invites").delete().eq("id", str(form, "id")));
    revalidatePath("/family");
    return "Invite cancelled";
  });
}

/** Give an older child their own login (age rule enforced in the database). */
export async function inviteAthlete(_: ActionResult, form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    await assertCanAct();
    const email = str(form, "email", 200).toLowerCase();
    if (!email.includes("@")) throw new Error("Enter an email address");
    const supabase = await createClient();
    check(await supabase.rpc("invite_athlete", { p_athlete: str(form, "athlete_id"), p_email: email }));
    revalidatePath("/family");
    return `Invited. They sign in to Baton with ${email}.`;
  });
}

export async function revokeAthleteLogin(_: ActionResult, form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    await assertCanAct();
    const supabase = await createClient();
    const athleteId = str(form, "athlete_id");
    check(await supabase.from("athlete_invites").delete().eq("athlete_id", athleteId));
    check(await supabase.from("athlete_accounts").delete().eq("athlete_id", athleteId));
    revalidatePath("/family");
    return "Login removed";
  });
}

export async function updateDisplayName(_: ActionResult, form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const v = await assertCanAct();
    const supabase = await createClient();
    check(await supabase.from("profiles").update({ display_name: str(form, "display_name") || null }).eq("user_id", v.userId));
    revalidatePath("/settings");
  });
}
