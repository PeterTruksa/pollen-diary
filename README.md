# Peľový Denník

A personal pollen and allergy symptom tracker PWA for Slovakia. Log weekly allergy symptoms, get automatic pollen data from Google Pollen API, and discover correlations between pollen levels and your symptoms.

## Features

- Weekly symptom logging (sneezing, nasal congestion, itchy eyes, cough, fatigue, etc.)
- Automatic weekly pollen data via Google Pollen API
- Yearly summary with Pearson correlation analysis — find which allergens trigger your symptoms
- Push notifications (Web Push / VAPID)
- PIN-based auth, single-user, fully private
- Offline-capable PWA

## Stack

| Layer | Technology |
|-------|-----------|
| Backend | [Cloudflare Workers](https://workers.cloudflare.com/) + [Hono](https://hono.dev/) |
| Database | Cloudflare D1 (SQLite) |
| Frontend | SvelteKit + Tailwind CSS + Chart.js |
| Hosting | Cloudflare Pages |
| Pollen data | Google Pollen API |

## Project structure

```
pollen-diary/
├── src/                    # Cloudflare Worker (backend)
│   ├── index.ts            # Entry point, middleware, routing
│   ├── types.ts            # Shared types and constants
│   ├── api/                # Route handlers
│   │   ├── auth.ts         # PIN register/login
│   │   ├── entries.ts      # Symptom entries (weekly)
│   │   ├── pollen.ts       # Pollen data endpoints
│   │   ├── settings.ts     # User settings & allergen list
│   │   └── summary.ts      # Yearly summary + correlations
│   ├── cron/
│   │   └── fetch-pollen.ts # Weekly cron: fetch & store pollen
│   ├── services/
│   │   ├── google-pollen.ts # Google Pollen API client
│   │   └── push.ts          # Web Push notifications
│   └── db/
│       └── schema.sql       # D1 database schema
└── frontend/               # SvelteKit PWA (frontend)
    ├── src/
    │   ├── lib/constants.ts # Shared constants
    │   └── service-worker.ts
    └── .env.production.example
```

## Setup

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/): `npm install -g wrangler`
- Cloudflare account
- Google Cloud project with Pollen API enabled

### Backend

```bash
# Install dependencies
npm install

# Create D1 database
wrangler d1 create pollen-diary-db
# Update database_id in wrangler.toml with the output

# Run migrations
npm run db:migrate          # local
npm run db:migrate:remote   # production

# Set secrets
wrangler secret put GOOGLE_API_KEY
wrangler secret put VAPID_PUBLIC_KEY
wrangler secret put VAPID_PRIVATE_KEY

# Dev
npm run dev

# Deploy
npm run deploy
```

### Frontend

```bash
cd frontend
npm install

# Copy and fill in env
cp .env.production.example .env.production
# Edit .env.production with your Worker URL and VAPID public key

# Dev
npm run dev

# Build & deploy to Cloudflare Pages
npm run build
npm run frontend:deploy   # from root
```

### Generating VAPID keys

```bash
npx web-push generate-vapid-keys
```

## API

All endpoints except auth require `Authorization: Bearer <token>` header (token is the PIN hash returned on login).

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/register` | Create account (PIN + location) |
| POST | `/api/auth/login` | Login, get token |
| GET | `/api/entries/:year` | All symptom entries for a year |
| GET | `/api/entries/:year/:week` | Entry for specific week |
| POST | `/api/entries` | Save/update weekly symptoms |
| GET | `/api/pollen/:year/:week` | Pollen data for a week |
| POST | `/api/pollen/refresh` | Manually trigger pollen fetch |
| GET | `/api/settings` | Get user settings & allergen list |
| PUT | `/api/settings/location` | Update location |
| PUT | `/api/settings/allergens` | Update suspected allergens |
| PUT | `/api/settings/push` | Save push subscription |
| GET | `/api/summary/:year` | Yearly stats + allergen correlations |

## License

MIT
