# bro-sh

`bro-sh` = Browse Shield + "shhh" quiet-relax mode.

This repo includes:
- `frontend/` bright, cartoony social-feed wellness UI demo
- `backend/` Supabase + Terra connector layer starter

## Quick start

### Frontend

Open:
- [/Users/KaterinaHuezo/Documents/Codex/2026-07-08/im/bro-sh/frontend/index.html](/Users/KaterinaHuezo/Documents/Codex/2026-07-08/im/bro-sh/frontend/index.html)

### Backend

```bash
cd /Users/KaterinaHuezo/Documents/Codex/2026-07-08/im/bro-sh/backend
npm install
cp .env.example .env
```

Fill `.env` with:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `TERRA_DEV_ID`
- `TERRA_API_KEY`

Run SQL schema:
- [/Users/KaterinaHuezo/Documents/Codex/2026-07-08/im/bro-sh/backend/supabase/schema.sql](/Users/KaterinaHuezo/Documents/Codex/2026-07-08/im/bro-sh/backend/supabase/schema.sql)

Start server:

```bash
npm run dev
```

Backend endpoints:
- `POST /api/connect/start`
- `POST /api/webhooks/terra`
- `GET /api/wellness/latest?externalUserId=<id>`
