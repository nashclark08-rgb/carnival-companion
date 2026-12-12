"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { afterLogin } from "@/app/actions/auth";

export function LoginForm() {
  const next = useSearchParams().get("next");
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { shouldCreateUser: true },
    });
    setBusy(false);
    if (error) setError(error.message);
    else setStep("code");
  }

  async function checkCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code.trim(),
      type: "email",
    });
    if (error) {
      setBusy(false);
      setError("That code didn't work. Check it, or send a new one.");
      return;
    }
    await afterLogin(next);
  }

  if (step === "email") {
    return (
      <form onSubmit={sendCode} className="card space-y-4">
        <div>
          <label htmlFor="email" className="label">Your email</label>
          <input
            id="email" type="email" required autoComplete="email" inputMode="email"
            className="input" value={email} onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        {error && <p className="text-sm text-red-700">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? "Sending…" : "Email me a sign-in code"}
        </button>
        <p className="text-xs text-muted">
          No password needed. We&apos;ll email you a 6-digit code.
        </p>
      </form>
    );
  }

  return (
    <form onSubmit={checkCode} className="card space-y-4">
      <p className="text-sm">
        We sent a code to <strong>{email}</strong>. It may take a minute, and check your junk folder.
      </p>
      <div>
        <label htmlFor="code" className="label">6-digit code</label>
        <input
          id="code" required autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6,10}"
          className="input text-center text-2xl tracking-[0.4em]" value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus
        />
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <button className="btn-primary w-full" disabled={busy || code.length < 6}>
        {busy ? "Checking…" : "Sign in"}
      </button>
      <button type="button" className="btn-secondary w-full" onClick={() => { setStep("email"); setCode(""); }}>
        Use a different email
      </button>
    </form>
  );
}
