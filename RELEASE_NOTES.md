# CareConnect AI v1.1.0

## Highlights
- **Light-mode UI & Motion**: Single cohesive light theme with custom themed dropdown (`Select`), local-date calendar (`DatePicker`), themed confirmation dialog (`ConfirmProvider`), and Construct AI gliding liquid pill motion across navigation and mode switches.
- **Unified Multi-Provider AI**: NexERP-style `Demo | Live AI` pill switch in both the top bar and chat header with auto-detection for **NVIDIA NIM** (`nvapi-`), **Google Gemini** (`AIza`), **Anthropic Claude** (`sk-ant-`), and **OpenAI** (`sk-`), plus **Test key** / **Clear key** and tab-scoped `sessionStorage` storage.
- **Mobile Ready**: Compact `320px`-safe header, safe-area bottom nav, stacked form controls, and viewport-clamped calendar popover.
- **Safety Screening**: Shared client/server regex screen for emergencies (**112**) and mental health crises (**Tele-MANAS 14416**) that always runs before any AI call and is never rate-limited.
- **Security Hardening**:
  - Strict origin-matched CORS (no wildcard `*` fallback), Bearer prefix check, payload size cap, and `GEMINI_API_KEY` preflight check in `supabase/functions/ai-chat/index.ts`.
  - Allowlisted `POST`-only, `nvapi-` Bearer-checked, rate-limited `/api/nvidia/v1/chat/completions` proxy in `nginx.conf` with `X-Frame-Options: DENY` and `Cross-Origin-Opener-Policy: same-origin` across Nginx, Vercel, and `_headers`.
  - Stricter `localStorage` sanitization (appointment date/time regex, length caps, safe settings typing) and corrupted baseline recovery in `useSync.ts`.
  - Read-only `permissions: contents: read` on CI workflow and HTTPS scheme validation on external library source links.
- **Docker & Cloud Ready**: Hardened `Dockerfile`, `docker-compose.yml` (`read_only`, `cap_drop: [ALL]`, `no-new-privileges`, `/healthz`), `render.yaml` (Singapore), and `vercel.json`.

## Install / Run
- Unzip `CareConnect-AI-v1.1.0-web.zip` and serve `dist/` with any SPA-aware static host (e.g. `npx serve dist -s -l 5180`).
- Or run with Docker: `docker compose up --build -d` and open `http://localhost:8080`.
- Verify checksum using `checksums.txt` (`sha256sum -c checksums.txt`).

## Known Limitations
- Demo appointments are local/fictional; no real clinic receives bookings.
- Real Supabase deployment and live provider API calls require your own project/keys.
- Keyword safety screening is English-only and not clinical triage.
