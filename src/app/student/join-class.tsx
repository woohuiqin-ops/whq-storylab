"use client";

import { useActionState } from "react";
import { joinClass } from "@/app/actions/student";

export function JoinClass() {
  const [state, action, pending] = useActionState(joinClass, undefined);
  return (
    <form action={action} className="card">
      <h2 className="font-semibold">Join your class</h2>
      <p className="mt-1 text-sm text-stone-600">Enter the class code your teacher gave you.</p>
      <div className="mt-3 flex gap-2">
        <input name="code" className="input max-w-40 uppercase" placeholder="e.g. K7Q2MX" required />
        <button className="btn" disabled={pending}>Join</button>
      </div>
      {state?.error && <p className="mt-2 text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
