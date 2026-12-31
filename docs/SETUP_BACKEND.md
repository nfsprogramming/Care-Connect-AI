# Backend setup (optional)

Without these steps the app runs fully in the browser.

1. Create a project at https://supabase.com and install the Supabase CLI.
2. `supabase init` (first time only), `supabase login`, `supabase link --project-ref YOUR_REF`
3. `supabase db push`: creates the tables and security rules.
4. `supabase secrets set GEMINI_API_KEY=your-key ALLOWED_ORIGIN=https://your-site.example`
5. `supabase functions deploy ai-chat`
6. In Authentication, URL configuration: set the Site URL and add `https://your-site.example/settings` (and `http://localhost:3000/settings`) as redirect URLs. Set up your own SMTP sender before real use.
7. Copy `.env.example` to `.env.local` and fill in the project URL and anon key. Set the same two variables on your host. Never use the service role key here.
8. `npm run build` and deploy `dist/`. `vercel.json` covers Vercel; `public/_headers` and `public/_redirects` cover Netlify and Cloudflare Pages.

## Check before real users
- Sign in with two accounts and confirm neither sees the other's data.
- Book the same slot from both; the second must be refused.
- Get legal advice on the Digital Personal Data Protection Rules, and write a full privacy notice with a contact person.
