export type ActionResult = { ok?: string; error?: string } | null;

/** Wraps a server action body so thrown errors come back as a message. */
export async function attempt(fn: () => Promise<string | void>): Promise<ActionResult> {
  try {
    const ok = await fn();
    return { ok: ok ?? "Saved" };
  } catch (e) {
    // redirect() and notFound() work by throwing; let them through.
    if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_")) {
      throw e;
    }
    const msg = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : "Something went wrong";
    return { error: msg };
  }
}

/** Throws Supabase errors so attempt() can report them. */
export function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

/** "100m, Long jump" -> ["100m", "Long jump"] */
export function parseEvents(raw: string): string[] {
  return raw.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 30);
}
