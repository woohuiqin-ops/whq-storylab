"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn } from "@/app/actions/auth";

export default function LoginPage() {
  const [state, action, pending] = useActionState(signIn, undefined);
  return (
    <main className="mx-auto w-full max-w-sm px-4 py-16">
      <Link href="/" className="text-lg font-bold text-indigo-700">StoryLab <span className="font-normal text-stone-500">by WHQ</span></Link>
      <form action={action} className="card mt-6 space-y-4">
        <h1 className="text-xl font-semibold">Sign in</h1>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input className="input" id="email" name="email" type="email" required autoComplete="email" />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label className="label" htmlFor="password">Password</label>
            <Link href="/forgot-password" className="mb-1 text-xs text-indigo-700 underline">Forgot password?</Link>
          </div>
          <input className="input" id="password" name="password" type="password" required autoComplete="current-password" />
        </div>
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
        <button className="btn w-full" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
        <p className="text-center text-sm text-stone-600">
          New here? <Link href="/signup" className="text-indigo-700 underline">Create an account</Link>
        </p>
      </form>
    </main>
  );
}
