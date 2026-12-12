"use server";

import { revalidatePath } from "next/cache";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/viewer";
import { attempt, check, parseEvents, type ActionResult } from "@/lib/action";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

// ---- Families -------------------------------------------------------------

export async function decideFamily(_: ActionResult, form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    await requireAdmin();
    const status = s(form, "status");
    if (!["approved", "rejected", "pending"].includes(status)) throw new Error("Bad status");
    const supabase = await createClient();
    check(await supabase.rpc("decide_family", { p_family: s(form, "family_id"), p_status: status }));
    revalidatePath("/admin", "layout");
    return status === "approved" ? "Approved" : status === "rejected" ? "Rejected" : "Set to pending";
  });
}

export async function deleteFamily(_: ActionResult, form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    await requireAdmin();
    const supabase = await createClient();
    check(await supabase.from("families").delete().eq("id", s(form, "family_id")));
    revalidatePath("/admin", "layout");
    return "Family deleted";
  });
}

// ---- Athletes (register with basic athletics details) ----------------------

function athleteFields(form: FormData) {
  const birth_year = Number(s(form, "birth_year"));
  const thisYear = new Date().getFullYear();
  if (!s(form, "first_name") || !s(form, "last_name")) throw new Error("First and last name are required");
  if (!Number.isInteger(birth_year) || birth_year < thisYear - 25 || birth_year > thisYear - 3) {
    throw new Error("Birth year doesn't look right");
  }
  if (!["F", "M", "X"].includes(s(form, "gender"))) throw new Error("Choose a category");
  return {
    first_name: s(form, "first_name"),
    last_name: s(form, "last_name"),
    birth_year,
    gender: s(form, "gender"),
    age_group: s(form, "age_group") || null,
    registration_number: s(form, "registration_number") || null,
    usual_events: parseEvents(s(form, "usual_events")),
  };
}

export async function adminSaveAthlete(_: ActionResult, form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const v = await requireAdmin();
    const supabase = await createClient();
    const fields = athleteFields(form);
    const id = s(form, "id");
    const familyId = s(form, "family_id") || null;
    if (id) {
      check(await supabase.from("athletes").update(fields).eq("id", id));
      check(await supabase.rpc("link_athlete", { p_athlete: id, p_family: familyId }));
    } else {
      check(await supabase.from("athletes").insert({
        ...fields, club_id: v.club.id, family_id: familyId, created_by: v.userId,
      }));
    }
    revalidatePath("/admin", "layout");
    return id ? "Saved" : `${fields.first_name} added`;
  });
}

export async function adminDeleteAthlete(_: ActionResult, form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    await requireAdmin();
    const supabase = await createClient();
    check(await supabase.from("athletes").delete().eq("id", s(form, "id")));
    revalidatePath("/admin", "layout");
    return "Deleted";
  });
}

// ---- Team (co-admins) -----------------------------------------------------

export async function inviteAdmin(_: ActionResult, form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const v = await requireAdmin();
    const email = s(form, "email").toLowerCase();
    if (!email.includes("@")) throw new Error("Enter an email address");
    const supabase = await createClient();
    check(await supabase.from("admin_invites").insert({ club_id: v.club.id, email, invited_by: v.userId }));
    revalidatePath("/admin/team");
    return `Invited. They become an admin when they sign in with ${email}.`;
  });
}

export async function cancelAdminInvite(_: ActionResult, form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    await requireAdmin();
    const supabase = await createClient();
    check(await supabase.from("admin_invites").delete().eq("id", s(form, "id")));
    revalidatePath("/admin/team");
    return "Invite cancelled";
  });
}

export async function removeAdmin(_: ActionResult, form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const v = await requireAdmin();
    if (v.state.admin_role !== "owner") throw new Error("Only the club owner can remove admins");
    const supabase = await createClient();
    check(await supabase.from("club_admins").delete().eq("club_id", v.club.id).eq("user_id", s(form, "user_id")));
    revalidatePath("/admin/team");
    return "Removed";
  });
}

// ---- Seasons ----------------------------------------------------------------

export async function addSeason(_: ActionResult, form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const v = await requireAdmin();
    const name = s(form, "name");
    const starts_on = s(form, "starts_on");
    const ends_on = s(form, "ends_on");
    if (!name || !starts_on || !ends_on) throw new Error("Name, start and end dates are required");
    if (ends_on < starts_on) throw new Error("The season must end after it starts");
    const supabase = await createClient();
    check(await supabase.from("seasons").insert({ club_id: v.club.id, name, starts_on, ends_on }));
    revalidatePath("/admin", "layout");
    return `${name} added`;
  });
}

export async function deleteSeason(_: ActionResult, form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    await requireAdmin();
    const supabase = await createClient();
    check(await supabase.from("seasons").delete().eq("id", s(form, "id")));
    revalidatePath("/admin", "layout");
    return "Season deleted";
  });
}

// ---- Club settings and logo -------------------------------------------------

export async function saveClub(_: ActionResult, form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const v = await requireAdmin();
    const hex = /^#[0-9a-fA-F]{6}$/;
    const brand_primary = s(form, "brand_primary");
    const brand_accent = s(form, "brand_accent");
    if (!hex.test(brand_primary) || !hex.test(brand_accent)) throw new Error("Colours must look like #EBC54D");
    const minAge = Number(s(form, "athlete_login_min_age"));
    if (!Number.isInteger(minAge) || minAge < 8 || minAge > 18) throw new Error("Minimum age must be 8 to 18");
    const supabase = await createClient();
    check(await supabase.from("clubs").update({
      name: s(form, "name"), brand_primary, brand_accent, athlete_login_min_age: minAge,
    }).eq("id", v.club.id));
    revalidatePath("/", "layout");
  });
}

const LOGO_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

/**
 * Uploads the club logo to the public "club-assets" bucket. Logos aren't
 * private, so a public bucket is fine; the admin check happens here and the
 * upload uses the service role, so no storage policies are needed for it.
 */
export async function uploadLogo(_: ActionResult, form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const v = await requireAdmin();
    const file = form.get("logo");
    if (!(file instanceof File) || file.size === 0) throw new Error("Choose an image");
    const ext = LOGO_TYPES[file.type];
    if (!ext) throw new Error("Use a PNG, JPG or WebP image");
    if (file.size > 2 * 1024 * 1024) throw new Error("Keep the logo under 2 MB");

    const db = createServiceClient();
    const bucket = "club-assets";
    const { data: buckets } = await db.storage.listBuckets();
    if (!buckets?.some((b) => b.name === bucket)) {
      await db.storage.createBucket(bucket, { public: true, fileSizeLimit: 2 * 1024 * 1024 });
    }
    const path = `${v.club.id}/logo-${Date.now()}.${ext}`;
    const up = await db.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) throw new Error(up.error.message);
    const url = db.storage.from(bucket).getPublicUrl(path).data.publicUrl;

    const supabase = await createClient();
    check(await supabase.from("clubs").update({ logo_url: url }).eq("id", v.club.id));
    revalidatePath("/", "layout");
    return "Logo updated";
  });
}

export async function resetLogo(): Promise<ActionResult> {
  return attempt(async () => {
    const v = await requireAdmin();
    const supabase = await createClient();
    check(await supabase.from("clubs").update({ logo_url: null }).eq("id", v.club.id));
    revalidatePath("/", "layout");
    return "Using the default logo";
  });
}
