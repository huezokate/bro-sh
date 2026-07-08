import dotenv from "dotenv";

dotenv.config();

function env(name, fallback = "") {
  return process.env[name] || fallback;
}

export const config = {
  port: Number(env("PORT", "8787")),
  supabaseUrl: env("SUPABASE_URL", env("NEXT_PUBLIC_SUPABASE_URL")),
  supabaseServiceRoleKey: env("SUPABASE_SERVICE_ROLE_KEY"),
  terraDevId: env("TERRA_DEV_ID"),
  terraApiKey: env("TERRA_API_KEY"),
  terraWebhookSecret: env("TERRA_WEBHOOK_SECRET"),
  ouraPersonalAccessToken: env("OURA_PERSONAL_ACCESS_TOKEN")
};
