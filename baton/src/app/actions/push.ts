"use server";

import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/viewer";
import { sendPush } from "@/lib/push";
import { attempt, check, type ActionResult } from "@/lib/action";

type Sub = { endpoint: string; keys: { p256dh: string; auth: string } };

export async function savePushSubscription(sub: Sub, userAgent: string) {
  const v = await getViewer();
  if (!sub?.endpoint?.startsWith("https://") || !sub.keys?.p256dh || !sub.keys?.auth) {
    throw new Error("Invalid subscription");
  }
  const supabase = await createClient();
  // A device that was signed in to another account keeps the same endpoint.
  // Holding the endpoint proves it is this browser, so drop the old row.
  await createServiceClient().from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  check(await supabase.from("push_subscriptions").insert({
    user_id: v.userId, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth,
    user_agent: userAgent.slice(0, 200),
  }));
}

export async function removePushSubscription(endpoint: string) {
  const supabase = await createClient();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
}

export async function sendTestPush(): Promise<ActionResult> {
  return attempt(async () => {
    const v = await getViewer();
    const { sent } = await sendPush([v.userId], {
      title: "Baton", body: "Notifications are working on this device.", url: "/settings", tag: "test",
    });
    return sent ? `Sent to ${sent} device${sent > 1 ? "s" : ""}` : "No devices registered yet";
  });
}
