"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireAdmin, VIEW_AS_COOKIE } from "@/lib/viewer";
import { createClient } from "@/lib/supabase/server";

/** Admin starts viewing the app as a family ("family:<id>") or athlete ("athlete:<id>"). */
export async function startViewAs(form: FormData) {
  await requireAdmin();
  const target = String(form.get("target") ?? "");
  const [kind, id] = target.split(":");
  const supabase = await createClient();
  // Confirm the target is visible to this admin (i.e. in their club).
  const table = kind === "family" ? "families" : kind === "athlete" ? "athletes" : null;
  if (!table || !id) throw new Error("Pick a family or athlete");
  const { data } = await supabase.from(table).select("id").eq("id", id).maybeSingle();
  if (!data) throw new Error("Not found");
  (await cookies()).set(VIEW_AS_COOKIE, `${kind}:${id}`, {
    httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 4,
  });
  redirect("/home");
}

export async function exitViewAs() {
  (await cookies()).delete(VIEW_AS_COOKIE);
  redirect("/admin");
}
