"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveFinishing, type FinishDetails } from "@/app/actions/finish";
import { callCoach } from "@/lib/coach-client";
import { COVER_STYLES, coverSvg, type CoverStyle } from "@/lib/cover";
import { ChapterPictures } from "./chapter-pictures";
import { PictureUpload } from "./picture-upload";
import { PromptHelper } from "./prompt-helper";

type Props = {
  bookId: string;
  title: string;
  genre: string;
  status: string;
  initial: FinishDetails;
  coverUrl?: string;
  isComic: boolean;
  chapters: { number: number; summary: string; pictures: { path: string; url?: string }[] }[];
};

export function FinishForm({ bookId, title, genre, status, initial, coverUrl, isComic, chapters }: Props) {
  const router = useRouter();
  const [d, setD] = useState<FinishDetails>(initial);
  const [ideas, setIdeas] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState<{ error?: string; ok?: string }>({});
  const [saving, start] = useTransition();
  const editable = status === "finishing";
  const set = (k: keyof FinishDetails, v: string) => setD((x) => ({ ...x, [k]: v }));

  async function askBlurb() {
    setAsking(true);
    setIdeas("");
    try {
      await callCoach({ kind: "blurb" }, setIdeas);
    } catch (e) {
      setIdeas(e instanceof Error ? e.message : "The AI coach is not available right now.");
    } finally {
      setAsking(false);
    }
  }

  function save(submit: boolean) {
    setMessage({});
    start(async () => {
      const r = await saveFinishing(d, submit);
      if (r.error) setMessage({ error: r.error });
      else {
        setMessage({ ok: submit ? "Sent to your teacher for final approval!" : "Saved." });
        router.refresh();
      }
    });
  }

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_340px]">
      <div className="space-y-5">
        {status === "book_submitted" && (
          <p className="rounded-lg bg-navy-50 p-3 text-sm text-navy-800">Your book is with your teacher for final approval.</p>
        )}
        {status === "complete" && (
          <div className="card space-y-3 border-gold-300 bg-gold-50">
            <h2 className="text-xl font-semibold">🎉 Your book is approved!</h2>
            <p className="text-sm text-stone-700">Download your e-book, or open the print version and choose “Save as PDF”.</p>
            <div className="flex flex-wrap gap-3">
              <a className="btn" href={`/api/book/${bookId}/epub`}>Download e-book (EPUB)</a>
              <a className="btn-secondary" href={`/book/${bookId}/print`} target="_blank">Open print version (PDF)</a>
            </div>
          </div>
        )}

        <fieldset disabled={!editable} className="card space-y-5">
          <div>
            <span className="label">Cover design</span>
            <div className="grid grid-cols-3 gap-3">
              {(Object.keys(COVER_STYLES) as CoverStyle[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => set("cover_style", k)}
                  className={`rounded-lg border-2 p-1 text-xs font-semibold ${d.cover_style === k ? "border-gold-500" : "border-transparent"}`}
                >
                  <span
                    className="block aspect-[5/8] w-full overflow-hidden rounded"
                    dangerouslySetInnerHTML={{ __html: coverSvg({ title, author: d.author_name, genre, style: k }).replace("<svg ", '<svg style="width:100%;height:100%" ') }}
                  />
                  <span className="mt-1 block">{COVER_STYLES[k].label}</span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-stone-500">
              Or upload your own cover, such as a drawing with your title on it. It replaces the designed cover.
            </p>
            <div className="mt-2 space-y-2">
              <PictureUpload target="cover" label="My own cover picture" url={coverUrl} editable={editable} tall />
              {editable && <PromptHelper target="cover" label="✨ Get prompts for a cover picture" />}
            </div>
          </div>
          <div>
            <label className="label" htmlFor="author">Author name on the cover</label>
            <input id="author" className="input" value={d.author_name} onChange={(e) => set("author_name", e.target.value)} />
            <p className="mt-1 text-xs text-stone-500">Your real name or a pen name.</p>
          </div>
          <div>
            <label className="label" htmlFor="dedication">Dedication (optional)</label>
            <input id="dedication" className="input" placeholder="For my family, who…" value={d.dedication} onChange={(e) => set("dedication", e.target.value)} />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="label" htmlFor="blurb">Back-cover blurb</label>
              {editable && (
                <button type="button" className="text-xs font-semibold text-gold-600 hover:underline disabled:opacity-50" onClick={askBlurb} disabled={asking}>
                  {asking ? "Thinking…" : "✨ Get AI ideas"}
                </button>
              )}
            </div>
            <textarea id="blurb" className="input" rows={5} value={d.blurb} onChange={(e) => set("blurb", e.target.value)} />
            <p className="mt-1 text-xs text-stone-500">A short teaser that makes readers want to open your book. Don&apos;t give away the ending!</p>
          </div>
          <div>
            <label className="label" htmlFor="about">About the author (optional)</label>
            <textarea id="about" className="input" rows={3} value={d.about_author} onChange={(e) => set("about_author", e.target.value)} />
          </div>
        </fieldset>

        <section className="card space-y-4">
          <div>
            <h2 className="font-semibold">{isComic ? "Comic pages" : "Illustrations (optional)"}</h2>
            <p className="text-sm text-stone-600">
              {isComic
                ? "Add the pictures for each chapter in reading order."
                : "Add pictures to any chapter: your own drawings, or pictures you made with an image tool."}{" "}
              The AI coach can write prompts you can paste into an image tool your teacher approves. Draw or generate
              the pictures there, save them, then upload them here (JPG or PNG).
            </p>
          </div>
          {editable && (
            <div className="rounded-lg border border-gold-300 bg-gold-50 p-3">
              <p className="text-sm font-medium">Start with your characters</p>
              <p className="text-xs text-stone-600">
                Make a picture of each main character first, and use the same descriptions every time so they look the same on every page.
              </p>
              <div className="mt-1">
                <PromptHelper target="characters" label="✨ Get character prompts" />
              </div>
            </div>
          )}
          <div className="space-y-3">
            {chapters.map((c) => (
              <ChapterPictures key={c.number} {...c} editable={editable} isComic={isComic} />
            ))}
          </div>
        </section>

        {editable && (
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn-secondary" disabled={saving} onClick={() => save(false)}>Save</button>
            <button className="btn-gold" disabled={saving} onClick={() => save(true)}>Send to my teacher for final approval</button>
            <a className="text-sm text-navy-700 underline" href={`/book/${bookId}/print`} target="_blank">Preview my book</a>
            {message.error && <span className="text-sm text-red-600">{message.error}</span>}
            {message.ok && <span className="text-sm text-emerald-700">{message.ok}</span>}
          </div>
        )}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        {coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={coverUrl} alt="My cover" className="mx-auto w-56 rounded-md shadow-xl" />
        ) : (
          <div
            className="mx-auto w-56 overflow-hidden rounded-md shadow-xl"
            dangerouslySetInnerHTML={{ __html: coverSvg({ title, author: d.author_name, genre, style: d.cover_style }).replace("<svg ", '<svg style="width:100%;height:auto;display:block" ') }}
          />
        )}
        {ideas !== null && (
          <div className="card text-sm">
            <h2 className="font-semibold">Blurb ideas</h2>
            {asking && !ideas && <p className="mt-2 animate-pulse text-stone-500">Reading your story…</p>}
            <div className="mt-2 whitespace-pre-wrap leading-relaxed">{ideas}</div>
          </div>
        )}
      </aside>
    </div>
  );
}
