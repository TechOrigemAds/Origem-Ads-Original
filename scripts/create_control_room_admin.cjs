const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");
const { createClient } = require("@supabase/supabase-js");

const envCandidates = [
  path.join(process.cwd(), ".env.local"),
  path.join(process.cwd(), "..", "supabase", ".env.local"),
  path.join(__dirname, "..", ".env.local"),
  path.join(__dirname, "..", "..", "supabase", ".env.local"),
];

const loadedEnvPath = envCandidates.find((candidate) => fs.existsSync(candidate));

if (loadedEnvPath) {
  dotenv.config({ path: loadedEnvPath });
} else {
  throw new Error("Não encontrei .env.local");
}

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const email = process.env.CONTROL_ROOM_ADMIN_EMAIL || "admin@origemads.local";
const password =
  process.env.CONTROL_ROOM_ADMIN_PASSWORD || "Troque-essa-senha-123!";

if (!SUPABASE_URL) throw new Error("Missing SUPABASE_URL");
if (!SERVICE_ROLE_KEY) throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY");

async function run() {
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      role: "control_room_admin",
      source: "smoke_test",
    },
  });

  if (error) {
    throw error;
  }

  console.log("Usuário criado/garantido:");
  console.log({
    id: data.user?.id,
    email: data.user?.email,
  });
}

run().catch((err) => {
  console.error("ERRO:", err.message);
  process.exit(1);
});