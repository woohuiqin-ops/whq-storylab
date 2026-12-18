"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { requestPasswordReset } from "@/app/actions/auth";

export default function ForgotPasswordPage() {
  const [state, action, pending] = useActionState(requestPasswordReset, undefined);
  return (
    <main className="mx-auto w-full max-w-sm px-4 py-16">
      <Link href="/" className="text-lg font-bold text-indigo-700">StoryLab <span className="font-normal text-stone-500">by WHQ</span></Link>
      <form action={action} className="card mt-6 space-y-4">
        <h1 className="text-xl font-semibold">Forgot your password?</h1>
        <p className="text-sm text-stone-600">Enter the email you signed up with and we&apos;ll email you a link to choose a new password.</p>
        <ExpiredNote />
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input className="input" id="email" name="email" type="email" required autoComplete="email" />
        </div>
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
        {state?.ok && <p className="text-sm text-emerald-700">{state.ok}</p>}
        <button className="btn w-full" disabled={pending}>{pending ? "Sending…" : "Send reset link"}</button>
        <p className="text-center text-sm"><Link href="/login" className="text-indigo-700 underline">Back to sign in</Link></p>
      </form>
    </main>
  );
}

function ExpiredNote() {
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the address bar after load
    setExpired(new URLSearchParams(window.location.search).has("expired"));
  }, []);
  if (!expired) return null;
  return <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900">That link has expired or was already used. Please ask for a new one.</p>;
}
