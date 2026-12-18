"use client";

import Link from "next/link";
import { useActionState } from "react";
import { updatePassword } from "@/app/actions/auth";

export default function ResetPasswordPage() {
  const [state, action, pending] = useActionState(updatePassword, undefined);
  return (
    <main className="mx-auto w-full max-w-sm px-4 py-16">
      <Link href="/" className="text-lg font-bold text-indigo-700">StoryLab <span className="font-normal text-stone-500">by WHQ</span></Link>
      <form action={action} className="card mt-6 space-y-4">
        <h1 className="text-xl font-semibold">Choose a new password</h1>
        <div>
          <label className="label" htmlFor="password">New password (at least 8 characters)</label>
          <input className="input" id="password" name="password" type="password" required minLength={8} autoComplete="new-password" />
        </div>
        <div>
          <label className="label" htmlFor="confirm">Type it again</label>
          <input className="input" id="confirm" name="confirm" type="password" required minLength={8} autoComplete="new-password" />
        </div>
        {state?.error && (
          <p className="text-sm text-red-600">
            {state.error}{" "}
            {state.error.includes("expired") && <Link href="/forgot-password" className="underline">Get a new link</Link>}
          </p>
        )}
        <button className="btn w-full" disabled={pending}>{pending ? "Saving…" : "Save new password"}</button>
      </form>
    </main>
  );
}
