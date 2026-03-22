"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let browserClient: SupabaseClient | null = null;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

function getRequiredEnv(name: "NEXT_PUBLIC_SUPABASE_URL" | "NEXT_PUBLIC_SUPABASE_ANON_KEY") {
  const value = name === "NEXT_PUBLIC_SUPABASE_URL" ? SUPABASE_URL : SUPABASE_ANON_KEY;

  if (value && value.trim().length > 0) {
    return value;
  }

  throw new Error(`Missing required env var: ${name}`);
}

export function getSupabaseBrowserClient(): SupabaseClient {
  if (!browserClient) {
    browserClient = createBrowserClient(
      getRequiredEnv("https://kyctmzaidgfcyxszgilp.supabase.co"),
      getRequiredEnv("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt5Y3RtemFpZGdmY3l4c3pnaWxwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIzMTQ0MDEsImV4cCI6MjA4Nzg5MDQwMX0.XFuGDVgd7NC2FAkkvsYqanTay3FhGSUpJ5T5D-4qVjE")
    );
  }

  return browserClient;
}
