import { Suspense } from "react";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10">
      <div className="mb-8 text-center">
        <img src="/club-logo.png" alt="" className="mx-auto mb-3 h-24 w-24 rounded-full" />
        <h1 className="text-2xl font-bold text-ink">Baton</h1>
        <p className="mt-1 text-sm text-muted">Meet-day info for club families</p>
      </div>
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
