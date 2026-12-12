"use client";

import { useEffect, useState } from "react";
import { removePushSubscription, savePushSubscription, sendTestPush } from "@/app/actions/push";

function keyToBytes(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

type Status = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";

export function PushToggle() {
  const [status, setStatus] = useState<Status>("loading");
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as unknown as { standalone?: boolean }).standalone === true;
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        setStatus(isIos && !standalone ? "ios-install" : "unsupported");
        return;
      }
      if (Notification.permission === "denied") return setStatus("denied");
      const reg = await navigator.serviceWorker.ready;
      setStatus((await reg.pushManager.getSubscription()) ? "on" : "off");
    })();
  }, []);

  async function turnOn() {
    setMsg(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyToBytes(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
      });
      await savePushSubscription(JSON.parse(JSON.stringify(sub)), navigator.userAgent);
      setStatus("on");
    } catch {
      setStatus(Notification.permission === "denied" ? "denied" : "off");
      setMsg("Couldn't turn on notifications.");
    }
  }

  async function turnOff() {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await removePushSubscription(sub.endpoint);
      await sub.unsubscribe();
    }
    setStatus("off");
  }

  if (status === "loading") return <p className="text-sm text-muted">Checking…</p>;
  if (status === "ios-install") {
    return (
      <p className="text-sm">
        On iPhone, first add Baton to your home screen: tap <strong>Share</strong>, then
        <strong> Add to Home Screen</strong>. Open Baton from there and turn notifications on.
      </p>
    );
  }
  if (status === "unsupported") return <p className="text-sm text-muted">This browser can&apos;t receive notifications.</p>;
  if (status === "denied") {
    return <p className="text-sm">Notifications are blocked for Baton. Allow them in your phone&apos;s settings, then come back.</p>;
  }
  return (
    <div className="space-y-2">
      <p className="text-sm">
        {status === "on" ? "On for this device." : "Get meet reminders and announcements on this device."}
      </p>
      <div className="flex flex-wrap gap-2">
        {status === "on" ? (
          <>
            <button className="btn-secondary" onClick={async () => setMsg((await sendTestPush())?.ok ?? null)}>Send a test</button>
            <button className="btn-secondary" onClick={turnOff}>Turn off</button>
          </>
        ) : (
          <button className="btn-primary" onClick={turnOn}>Turn on notifications</button>
        )}
      </div>
      {msg && <p className="text-sm text-muted">{msg}</p>}
    </div>
  );
}
