# bro-sh backend: Supabase + Terra Starter

This backend gives your project a single connector layer:
- `POST /api/connect/start` creates a Terra widget session.
- `POST /api/webhooks/terra` receives Terra data and stores it.
- `GET /api/wellness/latest?externalUserId=...` returns latest daily wellness summary.
- `GET /api/oura/latest?token=...` proxies Oura readiness/sleep (prototype friendly).

## 1) Install and configure

```bash
cd /Users/KaterinaHuezo/Documents/Codex/2026-07-08/im/bro-sh/backend
npm install
cp .env.example .env
```

Fill in `.env` with:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `TERRA_DEV_ID`
- `TERRA_API_KEY`

Optional:
- `OURA_PERSONAL_ACCESS_TOKEN` (if you do not want to pass token via query string)

## 2) Create tables in Supabase

Run the SQL in:
- [/Users/KaterinaHuezo/Documents/Codex/2026-07-08/im/bro-sh/backend/supabase/schema.sql](/Users/KaterinaHuezo/Documents/Codex/2026-07-08/im/bro-sh/backend/supabase/schema.sql)

Paste it into Supabase SQL editor and execute once.

## 3) Run backend

```bash
npm run dev
```

Server starts at `http://localhost:8787`.

## 4) Terra webhook

In Terra dashboard, set webhook URL to:
- `https://<your-public-domain>/api/webhooks/terra`

For local testing, expose your local server with a tunnel and use the tunnel URL.

## 5) Quick test flow

1. Call `POST /api/connect/start` with:
```json
{
  "externalUserId": "demo-user-1"
}
```
2. Open Terra widget URL returned by the API.
3. After Terra sends webhook events, call:
`GET /api/wellness/latest?externalUserId=demo-user-1`

## Notes

- This is intentionally minimal for a hackathon.
- Webhook signature verification is not implemented yet.
- The webhook parser stores raw payloads and extracts a small summary for `daily_wellness`.
- If Supabase/Terra are not configured, Oura proxy route can still run by itself.
