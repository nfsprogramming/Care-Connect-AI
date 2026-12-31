# Prompt for the next coding session

You are continuing CareConnect AI. Read `AGENTS.md` and `docs/agent/NOTES.md` first.

Goal: make the backend work against a real Supabase project.

1. Follow `docs/SETUP_BACKEND.md`. Ask me for anything only I can do (creating the project, keys, sending email).
2. Verify sign-in, sync between two browsers, that a second account sees none of the first account's data, double-booking rejection, account deletion and one Live AI reply.
3. Fix what fails, adding a test for each fix.
4. Report what you verified and what you could not.

Then propose, without building yet: a providers and slots table managed by clinic staff, merging local data at sign-in, realtime updates, and screening in Hindi and Tamil reviewed by a native speaker and a clinician.

Done means `npm test`, `npm run build` and `npm run check:server` pass.
