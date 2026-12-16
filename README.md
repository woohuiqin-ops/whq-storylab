# StoryLab by WHQ

A web app where students plan and write a novel or comic one chapter a week, with an AI writing
coach and teacher oversight. © WHQ Learning Hub.

Built with Next.js 16, Supabase (database and sign-in) and the Claude API.

## What works so far

- Sign-up and sign-in with name, email and password (teachers need a teacher code)
- Teachers create classes and get a 6-letter join code; students join with it
- Students choose novel or comic and fill in their plan: title, genre, plot, characters,
  settings, number of chapters, words or panels per chapter, start date, chapter outline
- "Get AI ideas" on each part of the plan (age-appropriate coaching, never writes the story)
- Students send the plan to their teacher; the teacher approves it or sends it back with a note
- Approval sets weekly due dates (chapter n is due start date + n weeks)
- Teacher dashboard: every student with stage, chapters done, and on track / due soon / behind
- Teacher comments on a student's book; AI usage count for the month

Next: chapter editor with AI review, cover and illustrations, EPUB/PDF export.

## Setting it up

1. Create a free Supabase project at https://supabase.com. In the SQL editor, run
   `supabase/schema.sql` once.
2. Create an Anthropic API key at https://console.anthropic.com and add a little credit.
3. Copy `.env.example` to `.env.local` and fill in the values
   (Supabase: Project settings > API).
4. `npm install`, then `npm run dev` and open http://localhost:3000.

To publish it, deploy to a host that runs Next.js (for example Netlify or Render) and set
the same environment variables there.
