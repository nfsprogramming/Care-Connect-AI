# Instructions for coding agents

CareConnect AI is a health information and visit preparation app. Read `docs/agent/NOTES.md` before changing anything. The next task is described in `docs/agent/PROMPT.md`.

## Commands
- `npm ci`: install (Node 22.6 or newer)
- `npm run dev`: dev server on port 3000
- `npm test`: unit and database tests
- `npm run build`: type check and production build
- `npm run check:server`: type check the Edge Function

Run the last three before calling a change done.

## Layout
- `src/pages`, `src/components`: UI. Theme tokens are in `src/index.css`.
- `src/context/AppContext.tsx`: app state and message sending
- `src/backend`: optional Supabase sync (`sync.ts` is pure and tested)
- `src/utils`: chat engine, storage validation, dates
- `supabase/`: database migration, `ai-chat` Edge Function, shared safety screen and prompt
- `tests/`: Node test runner

## Rules
1. Safety screening (`supabase/functions/_shared/safety.ts`) runs before any AI call, in the browser and on the server. Add a test for every phrase change. Prefer a false alarm to a missed emergency.
2. Never log message, symptom or checklist text.
3. No secrets in the repository or in `VITE_*` variables. The Supabase anon key is public by design; the service role key and Gemini key are not.
4. Every new table needs row level security, a policy and a test that another user cannot read it.
5. Never edit an applied migration; add a new one.
6. The app must keep working with no backend configured.
7. Use local dates (`toISODate`), never `toISOString().slice(0, 10)`.
8. Check new UI in light and dark mode, at 320px width and with the keyboard.
9. No scripts or fonts from other origins. If you add a network destination, update the CSP in both `vercel.json` and `public/_headers`.
10. Do not add diagnosis, dosage or drug interaction features without clinical and legal review.
