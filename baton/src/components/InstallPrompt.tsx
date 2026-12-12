"use client";

import { useEffect, useState } from "react";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const KEY = "baton-install-dismissed";

/**
 * Asks people to add Baton to their home screen, which iPhones need for
 * notifications. Android/Chrome gets a one-tap install; iPhone gets the
 * Share -> Add to Home Screen steps. Hidden once installed or dismissed.
 */
export function InstallPrompt() {
  const [mode, setMode] = useState<"hidden" | "android" | "ios">("hidden");
  const [evt, setEvt] = useState<BIPEvent | null>(null);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    let dismissed = false;
    try { dismissed = localStorage.getItem(KEY) === "1"; } catch {}
    if (standalone || dismissed) return;

    const ua = navigator.userAgent;
    const isIos = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1);
    if (isIos) {
      // Browser-only facts, so they can't be known during server render.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMode("ios");
      return;
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as BIPEvent);
      setMode("android");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const dismiss = () => {
    try { localStorage.setItem(KEY, "1"); } catch {}
    setMode("hidden");
  };

  if (mode === "hidden") return null;
  return (
    <section className="card flex items-start gap-3 border-accent">
      <img src="/icons/icon-192.png" alt="" className="h-12 w-12 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1 space-y-2 text-sm">
        <p className="font-semibold">Add Baton to your home screen</p>
        {mode === "ios" ? (
          <p>
            Tap <ShareIcon /> <strong>Share</strong> at the bottom of Safari, then <strong>Add to Home Screen</strong>.
            Open Baton from there to get meet reminders.
          </p>
        ) : (
          <>
            <p>It opens like an app and can send you meet reminders.</p>
            <button
              className="btn-primary"
              onClick={async () => {
                await evt?.prompt();
                const choice = await evt?.userChoice;
                if (choice?.outcome === "accepted") setMode("hidden");
              }}
            >
              Install
            </button>
          </>
        )}
      </div>
      <button onClick={dismiss} aria-label="Dismiss" className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center text-xl text-muted">
        ×
      </button>
    </section>
  );
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" className="inline h-4 w-4 align-text-bottom" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}
