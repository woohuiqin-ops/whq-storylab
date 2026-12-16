"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signUp } from "@/app/actions/auth";

export default function SignupPage() {
  const [state, action, pending] = useActionState(signUp, undefined);
  const [role, setRole] = useState<"student" | "teacher">("student");
  return (
    <main className="mx-auto w-full max-w-sm px-4 py-16">
      <Link href="/" className="text-lg font-bold text-indigo-700">StoryLab <span className="font-normal text-stone-500">by WHQ</span></Link>
      <form action={action} className="card mt-6 space-y-4">
        <h1 className="text-xl font-semibold">Create an account</h1>
        <div className="grid grid-cols-2 gap-2">
          {(["student", "teacher"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRole(r)}
              className={role === r ? "btn" : "btn-secondary"}
            >
              I&apos;m a {r}
            </button>
          ))}
        </div>
        <input type="hidden" name="role" value={role} />
        <div>
          <label className="label" htmlFor="full_name">Your name</label>
          <input className="input" id="full_name" name="full_name" required autoComplete="name" />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input className="input" id="email" name="email" type="email" required autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password (at least 8 characters)</label>
          <input className="input" id="password" name="password" type="password" required minLength={8} autoComplete="new-password" />
        </div>
        {role === "teacher" && (
          <div>
            <label className="label" htmlFor="teacher_code">Teacher code</label>
            <input className="input" id="teacher_code" name="teacher_code" required />
            <p className="mt-1 text-xs text-stone-500">Given to teachers by WHQ Learning Hub.</p>
          </div>
        )}
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
        <button className="btn w-full" disabled={pending}>{pending ? "Creating account…" : "Create account"}</button>
        <p className="text-center text-sm text-stone-600">
          Already have an account? <Link href="/login" className="text-indigo-700 underline">Sign in</Link>
        </p>
      </form>
    </main>
  );
}
