import Image from "next/image";
import Link from "next/link";
import { Header } from "@/components/header";

const STEPS = [
  ["Plan", "Choose a novel or a comic. Shape your title, plot, characters and settings, with ideas from an AI writing coach."],
  ["Write", "One chapter a week. The coach reviews every chapter, and your teacher follows your progress and adds comments."],
  ["Publish-ready", "Finish with a cover, illustrations and an e-book file you can be proud of."],
];

export default function Home() {
  return (
    <>
      <Header />
      <section className="bg-navy-700 text-white">
        <div className="mx-auto grid max-w-5xl items-center gap-10 px-4 py-16 md:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="eyebrow !text-gold-300">WHQ Learning Hub creative writing</p>
            <h1 className="mt-3 font-serif text-4xl font-semibold leading-tight !text-white md:text-5xl">
              Write your own book, <span className="text-gold-300">one chapter a week.</span>
            </h1>
            <p className="mt-5 text-lg text-navy-100">
              StoryLab guides students from a first idea to a finished e-book, with an AI writing coach
              and a teacher by their side.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup" className="btn-gold">Create an account</Link>
              <Link href="/login" className="rounded-lg border border-navy-200 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-600">
                Sign in
              </Link>
            </div>
          </div>
          <div className="hidden justify-center md:flex">
            <div className="rounded-2xl bg-cream p-8 shadow-xl ring-4 ring-gold-500/40">
              <Image src="/brand/whq-logo.png" alt="WHQ Learning Hub" width={300} height={204} priority />
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-5xl px-4 py-14">
        <p className="eyebrow text-center">How it works</p>
        <h2 className="mt-2 text-center text-3xl font-semibold">From idea to e-book in three stages</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <div key={title} className="card border-t-4 !border-t-gold-500">
              <span className="font-serif text-3xl font-semibold text-gold-500">{i + 1}</span>
              <h3 className="mt-2 font-serif text-lg font-semibold text-navy-700">{title}</h3>
              <p className="mt-1 text-sm text-stone-600">{text}</p>
            </div>
          ))}
        </div>
      </main>
    </>
  );
}
