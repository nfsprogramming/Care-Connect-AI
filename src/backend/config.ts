export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
/** Without both values the app runs exactly as a local-only app. */
export const backendEnabled = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
