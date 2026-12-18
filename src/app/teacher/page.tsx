import Link from "next/link";
import { Suspense } from "react";
import { Header } from "@/components/header";
import { BookStatus, pace } from "@/components/status";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createGroup } from "@/app/actions/teacher";
import { ClassRow } from "./class-row";

export default function TeacherPage() {
  return (
    <Suspense fallback={<p className="p-8 text-stone-500">Loading…</p>}>
      <TeacherHome />
    </Suspense>
  );
}

type Row = {
  studentId: string;
  name: string;
  className: string;
  bookId?: string;
  title?: string;
  format?: string;
  status?: string;
  done: number;
  total: number;
  pace?: ReturnType<typeof pace>;
  sort: number;
};

async function TeacherHome() {
  const me = await requireProfile("teacher");
  const supabase = await createClient();
  const { data: groups } = await supabase
    .from("groups")
    .select("id, name, join_code, group_members(student_id, profiles(full_name))")
    .eq("teacher_id", me.id)
    .order("created_at");

  const groupIds = (groups ?? []).map((g) => g.id);
  const { data: books } = groupIds.length
    ? await supabase
        .from("books")
        .select("id, student_id, title, format, status, chapter_count, chapters(status, due_date)")
        .in("group_id", groupIds)
        // Newest first, so a student who started more than once shows their current book
        // (the same one they see on their own dashboard).
        .order("created_at", { ascending: false })
    : { data: [] };

  const today = new Date().toISOString().slice(0, 10);
  const monthStart = today.slice(0, 8) + "01";
  const { data: usage } = await supabase
    .from("ai_usage")
    .select("input_tokens, output_tokens")
    .gte("created_at", monthStart);
  const aiCalls = usage?.length ?? 0;

  const rows: Row[] = [];
  for (const g of groups ?? []) {
    for (const m of g.group_members as unknown as { student_id: string; profiles: { full_name: string } | null }[]) {
      const book = books?.find((b) => b.student_id === m.student_id);
      const chapters = (book?.chapters ?? []) as { status: string; due_date: string | null }[];
      const p = book?.status === "writing" ? pace(chapters, today) : undefined;
      rows.push({
        studentId: m.student_id,
        name: m.profiles?.full_name ?? "Student",
        className: g.name,
        bookId: book?.id,
        title: book?.title,
        format: book?.format,
        status: book?.status,
        done: chapters.filter((c) => ["submitted", "reviewed", "final"].includes(c.status)).length,
        total: book?.chapter_count ?? 0,
        pace: p,
        sort: p?.key === "behind" ? 0 : book?.status === "plan_submitted" || book?.status === "book_submitted" ? 1 : p?.key === "soon" ? 2 : 3,
      });
    }
  }
  rows.sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));

  return (
    <>
      <Header name={me.full_name} role="teacher" />
      <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Your students</h1>
            <p className="text-sm text-stone-600">Students who are behind or waiting for plan approval are listed first.</p>
          </div>
          <p className="text-xs text-stone-500">AI requests this month: {aiCalls}</p>
        </div>

        <section className="card overflow-x-auto !p-0">
          {rows.length === 0 ? (
            <p className="p-6 text-sm text-stone-600">No students yet. Create a class below and share its code with your students.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Book</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Chapters</th>
                  <th className="px-4 py-3">This week</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {rows.map((r) => (
                  <tr key={r.studentId + r.className} className="hover:bg-stone-50">
                    <td className="px-4 py-3 font-medium">
                      {r.bookId ? <Link href={`/teacher/book/${r.bookId}`} className="text-navy-700 underline">{r.name}</Link> : r.name}
                    </td>
                    <td className="px-4 py-3 text-stone-600">{r.className}</td>
                    <td className="px-4 py-3">
                      {r.bookId ? (
                        <>
                          {r.title || <span className="text-stone-400">Untitled</span>}{" "}
                          <span className="text-xs text-stone-500">({r.format === "comic" ? "comic" : "novel"})</span>
                        </>
                      ) : (
                        <span className="text-stone-400">Not started</span>
                      )}
                    </td>
                    <td className="px-4 py-3">{r.status && <BookStatus status={r.status} />}</td>
                    <td className="px-4 py-3">{r.total ? `${r.done} / ${r.total}` : "–"}</td>
                    <td className="px-4 py-3">{r.pace && <span className={`badge ${r.pace.cls}`}>{r.pace.label}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="grid gap-6 md:grid-cols-2">
          <div className="card">
            <h2 className="font-semibold">Your classes</h2>
            {(groups ?? []).length === 0 && <p className="mt-2 text-sm text-stone-600">No classes yet.</p>}
            <ul className="mt-3 space-y-2">
              {(groups ?? []).map((g) => (
                <ClassRow key={g.id} id={g.id} name={g.name} code={g.join_code} students={(g.group_members as unknown[]).length} />
              ))}
            </ul>
          </div>
          <form action={createGroup} className="card space-y-3">
            <h2 className="font-semibold">Create a class</h2>
            <input name="name" className="input" placeholder="e.g. January 2027 Saturday workshop" required />
            <button className="btn">Create class</button>
            <p className="text-xs text-stone-500">You&apos;ll get a 6-letter code for students to join.</p>
          </form>
        </section>
      </main>
    </>
  );
}
