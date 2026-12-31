# Project notes (31 December 2026)

## What changed in 1.1.0
- New design on every screen, light and dark, desktop and mobile.
- Emergency and self-harm screening rewritten; Tele-MANAS 14416 added.
- Fixed: past bookings, broken printing, lost checklist text, blank screen on damaged data, tabs overwriting each other, typing indicator in the wrong chat, blank unknown routes.
- Offline app shell, self-hosted fonts, security headers, SPA fallback, privacy page, consent before Live AI, CI.
- Optional Supabase backend: email sign-in, sync, row level security, audit log, rate-limited AI proxy, account deletion.

## Verified
- Unit tests, including the migration on PGlite (in-process Postgres with a stand-in `auth` schema).
- Edge Function type check.
- Browser runs of the built app: security headers, deep links, offline, two tabs, damaged data, consent.
- Sign-in sync, slot clash, outage recovery and account deletion against a simulated Supabase API.
- The app against real Postgres and PostgREST 12, with the Edge Function running in Deno: saving, per-user isolation, slot clash, second device, a refused record, the AI reply and account deletion. Auth and Gemini were stand-ins.

## Not verified
- A real Supabase project: auth emails, PostgREST behaviour, RLS as deployed, the Edge Function at runtime.
- A real Gemini call, including the model name `gemini-3.8-flash`.
- Screen reader use, real phones, Safari and Firefox.

## Known limitations
- Screening is English keyword matching. It misses phrasings and other languages.
- Sync is last-write-wins per row. Two devices editing the same field keep the later write. There is no realtime; another device's changes appear after a reload.
- When an account already has data, unsynced local data from before sign-in is not merged.
- A reschedule into a taken slot is rejected and the server copy is restored.
- Providers and slots are hard-coded. No clinic receives bookings.
- The audit log is deleted with the account. Check retention duties before launch.
- A custom Supabase domain needs adding to the CSP.
