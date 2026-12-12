import "server-only";
import * as webpush from "web-push";
import { createServiceClient } from "@/lib/supabase/server";

export type PushPayload = { title: string; body: string; url?: string; tag?: string };

let configured = false;
function configure() {
  if (configured) return;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) throw new Error("Push keys are not set (NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)");
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", pub, priv);
  configured = true;
}

/**
 * Sends a notification to every device of the given users. Uses the service
 * role because the sender (e.g. an admin) can't read other users' push
 * subscriptions. Callers must already have checked the sender may notify
 * these users. Expired subscriptions are removed.
 */
export async function sendPush(userIds: string[], payload: PushPayload): Promise<{ sent: number; failed: number }> {
  if (userIds.length === 0) return { sent: 0, failed: 0 };
  configure();
  const db = createServiceClient();
  const { data: subs, error } = await db
    .from("push_subscriptions").select("id, endpoint, p256dh, auth").in("user_id", userIds);
  if (error) throw new Error(error.message);

  let sent = 0;
  let failed = 0;
  const gone: string[] = [];
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload),
          { TTL: 60 * 60 * 6, urgency: "high" },
        );
        sent++;
      } catch (e) {
        failed++;
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) gone.push(s.id);
      }
    }),
  );
  if (gone.length) await db.from("push_subscriptions").delete().in("id", gone);
  return { sent, failed };
}
