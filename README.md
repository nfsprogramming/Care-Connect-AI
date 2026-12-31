# CareConnect AI

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-blue.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61dafb.svg)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6.4-646cff.svg)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8.svg)](https://tailwindcss.com/)

CareConnect AI is a light-mode health information and doctor-visit preparation web app built with React 19, TypeScript, Vite 6, and Tailwind CSS v4. It works completely offline with a keyword-based demo assistant and supports optional Live AI (auto-detected unified API key for NVIDIA NIM, Google Gemini, Anthropic Claude, or OpenAI) as well as an optional Supabase backend.

> **Disclaimer**: CareConnect AI provides general educational health information only. It does **not** diagnose conditions, prescribe dosages, or replace a qualified clinician. In an emergency, call **112** (India) or your local emergency number. For mental health crisis support in India, call **Tele-MANAS 14416**.

---

## Features

- **Ask AI**: Gliding `Demo | Live AI` pill switch in both the top bar and chat header.
  - **Demo mode**: Offline keyword-based responses for common symptoms, medicines, and visit prep.
  - **Live AI (Unified Key)**: Auto-detects provider from one key box — **NVIDIA NIM** (`nvapi-`), **Google Gemini** (`AIza`), **Anthropic Claude** (`sk-ant-`), or **OpenAI** (`sk-`) — with a provider badge, show/hide toggle, **Test key**, and **Clear key**. API keys stay in `sessionStorage` (tab-only).
- **Safety Screening**: Shared regex screen (`supabase/functions/_shared/safety.ts`) runs locally (and on the Edge Function) before any AI call, surfacing **112** and **Tele-MANAS 14416** without rate-limiting urgent messages.
- **Visits (Demo)**: Book, reschedule, cancel, and filter demo appointments using custom themed dropdown (`Select`), local-date calendar (`DatePicker`), and themed confirmation dialogs.
- **Health Library**: 12 plain-language health articles with search, category filters, bookmarks, and HTTPS-checked source links.
- **Medicines**: Safety notes and pharmacist questions for 8 common medicines (no dosages or interaction checks).
- **Visit Prep**: Auto-saved checklist with printable summary layout and FAQs.
- **Privacy & Accessibility**: Self-hosted Inter font, offline app shell (`vite-plugin-pwa`), large text, reduced motion (honoring `prefers-reduced-motion`), and a `/privacy` page.
- **Optional Supabase Sync**: Email magic-link sign-in, row-level security, global slot uniqueness, read-only audit log, rate-limited AI proxy (`20 / 10 min`), and account deletion.

---

## Tech Stack

- **Frontend**: React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4, React Router 7, Lucide icons, `@fontsource-variable/inter`, `vite-plugin-pwa`.
- **Optional Backend**: Supabase (Postgres + RLS migrations + Deno `ai-chat` Edge Function).
- **Testing**: Node built-in test runner (`node --experimental-strip-types --test`), PGlite (in-process Postgres), Deno type check.
- **Deployment**: Vercel (`vercel.json`), Render Docker (`render.yaml` + `Dockerfile` + `nginx.conf`), Netlify/Cloudflare Pages (`public/_headers`, `public/_redirects`).

---

## Screenshots

See [`docs/SCREENSHOTS.md`](docs/SCREENSHOTS.md) for the full gallery.

| Dashboard Overview | AI Health Chat | Emergency Triage |
| :---: | :---: | :---: |
| ![Dashboard](docs/screenshots/01-dashboard-overview.png) | ![Chat](docs/screenshots/03-ai-health-chat.png) | ![Emergency](docs/screenshots/04-emergency-triage-alert.png) |

---

## Prerequisites

- **Node.js** `22.6+` (required for `npm test`)
- **npm** `9+`

---

## Getting Started

```bash
git clone https://github.com/nfsprogramming/Care-Connect-AI.git
cd Care-Connect-AI
npm ci
npm run dev
```

Open `http://localhost:5180`.

---

## Configuration

Copy `.env.example` to `.env.local` only if connecting an optional Supabase backend:

```bash
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

Without both values, the app runs completely in browser-only mode. Never put private secrets (`GEMINI_API_KEY`, Supabase service role key) in `VITE_*` variables. See [`docs/SETUP_BACKEND.md`](docs/SETUP_BACKEND.md) for Supabase setup.

---

## Docker

Run the production build behind an unprivileged, read-only Nginx container with the allowlisted `/api/nvidia/v1/chat/completions` proxy and `/healthz` endpoint:

```bash
# Build and start
docker compose up --build -d

# View logs
docker compose logs -f

# Stop and remove container
docker compose down

# Rebuild from scratch / reset
docker compose down -v --remove-orphans
docker compose up --build -d
```

Open `http://localhost:8080`. (No server database volume is required because data lives in the browser or an external Supabase project.)

Scan the built image with Trivy or Docker Scout:

```bash
trivy image careconnect-ai:latest
# or
docker scout quickview careconnect-ai:latest
```

---

## Project Structure

```text
src/
  backend/        Optional Supabase client, config, pure sync engine, React hook
  components/     Layout, ModeSwitch, Controls (Select/DatePicker), Confirm, ErrorBoundary, ui
  context/        AppContext state reducer, cross-tab sync, message sender
  data/           Seed data, health articles, medications
  pages/          Dashboard, Chat, Appointments, HealthLibrary, Medications, PatientSupport, Settings, Privacy, NotFound
  types/          Shared TypeScript types
  utils/          Chat engine, unified AI providers, storage sanitizer, dates, liquid pill hook
supabase/
  functions/      Deno Edge Function (ai-chat) + shared safety screen and prompt
  migrations/     Postgres schema, RLS policies, quota RPC, audit log trigger
tests/            Node unit + PGlite database tests
```

---

## Verification & Build

```bash
npm test            # safety screening, topic routing, storage validation, PGlite DB/RLS tests
npm run build       # TypeScript check + Vite production build + PWA precache
npm run check:server # Deno type check on supabase/functions/ai-chat/index.ts
npm run preview     # Preview production dist/ locally (includes /api/nvidia proxy)
```

---

## Releases & Deployment

- **GitHub Releases**: [CareConnect AI Releases](https://github.com/nfsprogramming/Care-Connect-AI/releases)
- **Vercel**: Configured via `vercel.json` (SPA fallback, `/api/nvidia` rewrite, strict CSP & headers).
- **Render**: Configured via `render.yaml` (`careconnect-ai` Docker web service, Singapore region, `/healthz`).

---

## Security & Limitations

- Keyword-based English safety screening is not clinical triage and may miss unusual phrasings or other languages.
- Live AI keys entered in the browser are stored only in `sessionStorage` and are visible to anyone with access to that browser tab; Anthropic Claude browser calls require `anthropic-dangerous-direct-browser-access`. For public deployments, route Live AI calls through the Supabase Edge Function.
- Appointments and providers are demo records only; no clinic receives bookings.
- Real Supabase deployment and live provider API calls have not been verified in this environment.

---

## Contributing

1. Fork the repository and create a feature branch.
2. Run `npm test`, `npm run build`, and `npm run check:server`.
3. Open a pull request.

---

## License

Licensed under the [MIT License](LICENSE). Copyright (c) 2026 Premkumar S.
