"use client";

import { useState, useTransition } from "react";
import { deleteGroup, renameGroup } from "@/app/actions/teacher";

export function ClassRow({ id, name, code, students }: { id: string; name: string; code: string; students: number }) {
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ error?: string }>) =>
    start(async () => {
      const r = await fn();
      if (r.error) setError(r.error);
      else {
        setError(undefined);
        setMode("view");
      }
    });

  return (
    <li className="rounded-lg bg-stone-50 px-3 py-2 text-sm">
      {mode === "edit" ? (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => renameGroup(id, value));
          }}
        >
          <input className="input !py-1" value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
          <button className="btn !py-1" disabled={pending}>Save</button>
          <button type="button" className="btn-secondary !py-1" onClick={() => { setValue(name); setMode("view"); }}>Cancel</button>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>{name} · {students} {students === 1 ? "student" : "students"}</span>
          <span className="flex items-center gap-3">
            <span>Code: <strong className="font-mono tracking-wider">{code}</strong></span>
            <button className="text-xs font-semibold text-indigo-700 hover:underline" onClick={() => setMode("edit")}>Rename</button>
            <button className="text-xs font-semibold text-red-700 hover:underline" onClick={() => setMode("delete")}>Delete</button>
          </span>
        </div>
      )}
      {mode === "delete" && (
        <div className="mt-2 rounded-lg border border-red-200 bg-red-50 p-3">
          <p>
            Delete <strong>{name}</strong>?{" "}
            {students > 0
              ? `Its ${students} ${students === 1 ? "student" : "students"} will leave the class but keep their accounts and books. You won't see their work until they join another class of yours.`
              : "It has no students."}{" "}
            This can&apos;t be undone.
          </p>
          <div className="mt-2 flex gap-2">
            <button className="btn !bg-red-600 !py-1 hover:!bg-red-700" disabled={pending} onClick={() => run(() => deleteGroup(id))}>
              {pending ? "Deleting…" : "Delete class"}
            </button>
            <button className="btn-secondary !py-1" onClick={() => setMode("view")}>Keep it</button>
          </div>
        </div>
      )}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </li>
  );
}
