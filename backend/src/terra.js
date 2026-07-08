import { z } from "zod";

const TERRA_API_BASE = "https://api.tryterra.co/v2";

const widgetResponseSchema = z.object({
  status: z.string().optional(),
  session_id: z.string().optional(),
  url: z.string().url().optional(),
  token: z.string().optional()
});

function terraHeaders(config) {
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    "dev-id": config.terraDevId,
    "x-api-key": config.terraApiKey
  };
}

export async function generateWidgetSession({
  config,
  referenceId,
  providers = ["OURA", "GARMIN", "FITBIT", "APPLE", "SAMSUNG"]
}) {
  const response = await fetch(`${TERRA_API_BASE}/auth/generateWidgetSession`, {
    method: "POST",
    headers: terraHeaders(config),
    body: JSON.stringify({
      reference_id: referenceId,
      providers
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Terra generateWidgetSession failed: ${response.status} ${errorText}`);
  }

  const payload = await response.json();
  const parsed = widgetResponseSchema.safeParse(payload);
  if (!parsed.success) {
    return payload;
  }
  return parsed.data;
}
