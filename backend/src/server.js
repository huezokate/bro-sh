import cors from "cors";
import express from "express";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

import { config } from "./config.js";
import { generateWidgetSession } from "./terra.js";

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

const supabase =
  config.supabaseUrl && config.supabaseServiceRoleKey
    ? createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
        auth: { persistSession: false }
      })
    : null;

const startConnectSchema = z.object({
  externalUserId: z.string().min(1),
  providers: z.array(z.string()).optional()
});

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

function requireSupabase(res) {
  if (supabase) {
    return true;
  }
  res.status(400).json({
    ok: false,
    error: "Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
  });
  return false;
}

function recentDateRange(days = 7) {
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - days);
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: today.toISOString().slice(0, 10)
  };
}

app.get("/api/oura/latest", async (req, res) => {
  try {
    const token = String(req.query.token || config.ouraPersonalAccessToken || "").trim();
    if (!token) {
      return res.status(400).json({
        ok: false,
        error: "Missing Oura token. Provide ?token=... or set OURA_PERSONAL_ACCESS_TOKEN."
      });
    }

    const { startDate, endDate } = recentDateRange(7);
    const authHeaders = {
      Authorization: `Bearer ${token}`,
      Accept: "application/json"
    };

    const [readinessResponse, sleepResponse] = await Promise.all([
      fetch(
        `https://api.ouraring.com/v2/usercollection/daily_readiness?start_date=${startDate}&end_date=${endDate}`,
        { headers: authHeaders }
      ),
      fetch(
        `https://api.ouraring.com/v2/usercollection/daily_sleep?start_date=${startDate}&end_date=${endDate}`,
        { headers: authHeaders }
      )
    ]);

    if (!readinessResponse.ok || !sleepResponse.ok) {
      const readinessError = await readinessResponse.text();
      const sleepError = await sleepResponse.text();
      return res.status(400).json({
        ok: false,
        error: "Oura request failed",
        details: {
          readinessStatus: readinessResponse.status,
          sleepStatus: sleepResponse.status,
          readinessError,
          sleepError
        }
      });
    }

    const readinessPayload = await readinessResponse.json();
    const sleepPayload = await sleepResponse.json();
    const readinessItem = readinessPayload?.data?.[readinessPayload.data.length - 1];
    const sleepItem = sleepPayload?.data?.[sleepPayload.data.length - 1];

    if (!readinessItem) {
      return res.status(404).json({
        ok: false,
        error: "No readiness data returned from Oura."
      });
    }

    return res.json({
      ok: true,
      data: {
        readiness: readinessItem.score ?? null,
        sleepScore: sleepItem?.score ?? null,
        day: readinessItem.day ?? sleepItem?.day ?? null
      }
    });
  } catch (error) {
    return res.status(500).json({
      ok: false,
      error: error instanceof Error ? error.message : "Unknown Oura proxy error"
    });
  }
});

app.post("/api/connect/start", async (req, res) => {
  try {
    if (!requireSupabase(res)) {
      return;
    }
    if (!config.terraDevId || !config.terraApiKey) {
      return res.status(400).json({
        ok: false,
        error: "Terra is not configured. Set TERRA_DEV_ID and TERRA_API_KEY."
      });
    }

    const parsed = startConnectSchema.parse(req.body);
    const { externalUserId, providers } = parsed;

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .upsert({ external_user_id: externalUserId }, { onConflict: "external_user_id" })
      .select("id, external_user_id")
      .single();

    if (profileError) {
      throw profileError;
    }

    const widgetSession = await generateWidgetSession({
      config,
      referenceId: externalUserId,
      providers
    });

    await supabase.from("device_connections").upsert(
      {
        profile_id: profile.id,
        provider: "terra",
        reference_id: externalUserId,
        status: "pending"
      },
      { onConflict: "profile_id,provider,reference_id" }
    );

    res.json({
      ok: true,
      profile,
      widgetSession
    });
  } catch (error) {
    res.status(400).json({
      ok: false,
      error: error instanceof Error ? error.message : "Unknown error"
    });
  }
});

app.post("/api/webhooks/terra", async (req, res) => {
  try {
    if (!requireSupabase(res)) {
      return;
    }

    const payload = req.body;
    const externalUserId =
      payload?.reference_id ||
      payload?.user?.reference_id ||
      payload?.user?.user_id ||
      payload?.user_id ||
      "unknown-user";
    const eventType = payload?.type || payload?.event || "unknown";

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .upsert({ external_user_id: externalUserId }, { onConflict: "external_user_id" })
      .select("id")
      .single();
    if (profileError) {
      throw profileError;
    }

    const { error: eventError } = await supabase.from("terra_events").insert({
      profile_id: profile.id,
      event_type: eventType,
      raw_payload: payload
    });
    if (eventError) {
      throw eventError;
    }

    // Basic extraction for hackathon demo. Keep only top-level summary fields.
    const day = payload?.data?.[0] || payload?.data || {};
    const summaryDate = day?.metadata?.start_time?.slice?.(0, 10) || new Date().toISOString().slice(0, 10);
    const sleepScore = day?.scores?.sleep || day?.sleep_score || null;
    const readinessScore = day?.scores?.recovery || day?.readiness || null;
    const restingHr = day?.heart_rate_data?.summary?.resting_hr_bpm || day?.resting_hr || null;
    const hrv = day?.heart_rate_data?.summary?.avg_hrv_sdnn || day?.hrv || null;
    const sleepHours = day?.sleep_durations_data?.other?.duration_in_bed_seconds
      ? Number(day.sleep_durations_data.other.duration_in_bed_seconds) / 3600
      : null;

    await supabase.from("daily_wellness").upsert(
      {
        profile_id: profile.id,
        summary_date: summaryDate,
        source: "terra",
        sleep_score: sleepScore,
        readiness_score: readinessScore,
        resting_hr: restingHr,
        hrv,
        sleep_hours: sleepHours
      },
      { onConflict: "profile_id,summary_date,source" }
    );

    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({
      ok: false,
      error: error instanceof Error ? error.message : "Unknown webhook error"
    });
  }
});

app.get("/api/wellness/latest", async (req, res) => {
  try {
    if (!requireSupabase(res)) {
      return;
    }

    const externalUserId = String(req.query.externalUserId || "");
    if (!externalUserId) {
      return res.status(400).json({ ok: false, error: "externalUserId is required" });
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("external_user_id", externalUserId)
      .single();
    if (profileError) {
      throw profileError;
    }

    const { data, error } = await supabase
      .from("daily_wellness")
      .select("*")
      .eq("profile_id", profile.id)
      .order("summary_date", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      throw error;
    }

    res.json({ ok: true, data });
  } catch (error) {
    res.status(400).json({
      ok: false,
      error: error instanceof Error ? error.message : "Unknown error"
    });
  }
});

app.listen(config.port, () => {
  console.log(`Sunny feed backend listening on http://localhost:${config.port}`);
});
