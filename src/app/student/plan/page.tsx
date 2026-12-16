import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Header } from "@/components/header";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Plan } from "@/lib/plan";
import { PlanForm } from "./plan-form";

export default function PlanPage() {
  return (
    <Suspense fallback={<p className="p-8 text-stone-500">Loading…</p>}>
      <PlanLoader />
    </Suspense>
  );
}

async function PlanLoader() {
  const me = await requireProfile("student");
  const supabase = await createClient();
  const { data: book } = await supabase
    .from("books")
    .select("*")
    .eq("student_id", me.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!book) redirect("/student");

  const { data: chapters } = await supabase
    .from("chapters")
    .select("number, summary")
    .eq("book_id", book.id)
    .order("number");

  const plan: Plan = {
    format: book.format,
    title: book.title,
    genre: book.genre,
    plot: book.plot,
    characters: book.characters,
    settings: book.settings,
    chapter_count: book.chapter_count,
    target_length: book.target_length,
    start_date: book.start_date,
    outline: Array.from({ length: book.chapter_count }, (_, i) => chapters?.[i]?.summary ?? ""),
  };

  return (
    <>
      <Header name={me.full_name} role="student" />
      <main className="mx-auto w-full max-w-5xl px-4 py-8">
        <Link href="/student" className="text-sm text-indigo-700 underline">← Back</Link>
        <h1 className="mt-2 text-2xl font-bold">My book plan</h1>
        <PlanForm initial={plan} editable={book.status === "planning"} />
      </main>
    </>
  );
}
