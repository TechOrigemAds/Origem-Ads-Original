import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

function getRequiredEnv(
  name: "NEXT_PUBLIC_SUPABASE_URL" | "NEXT_PUBLIC_SUPABASE_ANON_KEY"
): string {
  const value = process.env[name];

  if (value && value.trim().length > 0) {
    return value;
  }

  throw new Error(`Missing required env var: ${name}`);
}

export async function createClient(): Promise<SupabaseClient> {
  const cookieStore = await cookies();

  return createServerClient(
    getRequiredEnv("https://kyctmzaidgfcyxszgilp.supabase.co"),
    getRequiredEnv("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt5Y3RtemFpZGdmY3l4c3pnaWxwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIzMTQ0MDEsImV4cCI6MjA4Nzg5MDQwMX0.XFuGDVgd7NC2FAkkvsYqanTay3FhGSUpJ5T5D-4qVjE"),
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value, options } of cookiesToSet) {
            try {
              cookieStore.set(name, value, options);
            } catch {
              // Server Components may not always allow setting cookies in this phase.
            }
          }
        },
      },
    }
  );
}
