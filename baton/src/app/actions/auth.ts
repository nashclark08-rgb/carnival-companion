"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { VIEW_AS_COOKIE } from "@/lib/viewer";

/** Runs right after a successful code check: accepts any pending invites. */
export async function afterLogin(next: string | null) {
  const supabase = await createClient();
  await supabase.rpc("accept_invites");
  // Only allow same-site relative paths.
  const safe = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  redirect(safe);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  (await cookies()).delete(VIEW_AS_COOKIE);
  redirect("/login");
}
