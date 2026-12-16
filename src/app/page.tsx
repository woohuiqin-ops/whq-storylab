import Link from "next/link";
import { Header } from "@/components/header";

export default function Home() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-4xl font-bold tracking-tight">Write your own book, one chapter a week.</h1>
        <p className="mt-4 text-lg text-stone-600">
          Plan your novel or comic, write on a schedule, get feedback from an AI writing coach and
          your teacher, and finish with an e-book you are proud of.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/signup" className="btn">Create an account</Link>
          <Link href="/login" className="btn-secondary">Sign in</Link>
        </div>
        <div className="mt-14 grid gap-4 text-left sm:grid-cols-3">
          {[
            ["1. Plan", "Choose novel or comic. Shape your title, plot, characters and settings with AI ideas."],
            ["2. Write", "One chapter a week. The AI coach reviews each chapter and your teacher comments."],
            ["3. Finish", "Add a cover and illustrations, then export your e-book."],
          ].map(([title, text]) => (
            <div key={title} className="card">
              <h2 className="font-semibold">{title}</h2>
              <p className="mt-1 text-sm text-stone-600">{text}</p>
            </div>
          ))}
        </div>
      </main>
    </>
  );
}
