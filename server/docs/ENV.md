# Environment variables

Source of truth: `server/src/config/env.js` (loaded via `dotenv`).

Set secrets in `server/.env` (EC2 and local). Prefer env vars over code defaults.

## Core

| Variable | Default | Notes |
|----------|---------|--------|
| `NODE_ENV` | `development` | `production` enforces required secrets |
| `PORT` | `3000` | HTTP port |
| `MONGODB_URI` | *(required in production)* | MongoDB connection string |
| `JWT_SECRET` | *(required in production)* | Access token signing |
| `JWT_EXPIRE` | `5m` | Access token lifetime |
| `JWT_REFRESH_SECRET` | *(required in production)* | Refresh token signing |
| `JWT_REFRESH_EXPIRE` | `7d` | Refresh token lifetime |
| `CORS_ORIGIN` | `*` | `*` reflects request origin; or comma-separated allowlist |
| `LOG_LEVEL` | `info` | Winston level |
| `HOST` | `0.0.0.0` | Bind address. PM2 sets `127.0.0.1` on EC2 (only Nginx reaches Node) |
| `TRUST_PROXY` | `1` | Proxies in front of Node: `1` = Nginx, `2` = ALB + Nginx |
| `MONGODB_MAX_POOL_SIZE` | `20` | Connections per Node process |
| `MONGODB_TLS_CA_FILE` | | Amazon DocumentDB only: path to `global-bundle.pem` |
| `PM2_INSTANCES` | `max` | PM2 cluster workers (`ecosystem.config.js`) |

## Phone OTP (User / Cobbler mobile login)

| Variable | Default | Notes |
|----------|---------|--------|
| `OTP_EXPIRE_MINUTES` | `5` | OTP lifetime |
| `OTP_LENGTH` | `6` | Digits |
| `OTP_MAX_ATTEMPTS` | `3` | Verify attempts per OTP |
| ~~`USE_MSG91_SMS`~~ | *(removed)* | Phone OTP mode is **platform-based** via `X-Client-Platform` (`web` → Dev OTP in response; `android`/`ios` → MSG91 SMS, no OTP in response). |
| `MSG91_AUTH_KEY` | *(empty unless set)* | MSG91 dashboard Authkey |
| `MSG91_FLOW_ID` | *(empty unless set)* | MSG91 **SMS Flow / Template** id (SMS → Templates). Preferred. |
| `MSG91_TEMPLATE_ID` | *(empty unless set)* | Legacy alias for flow id if `MSG91_FLOW_ID` is unset |
| `MSG91_SENDER_ID` | *(empty)* | Optional; only if the flow sender is FromAPI |
| `MSG91_OTP_VAR` | `number` | Flow variable name for the code (`##number##` → `number`). Case-sensitive. Comma-separated allowed. App also sends aliases (`number`, `OTP`, `VAR1`, …). |
| `ANDROID_SMS_APP_HASH` | release hash | 11-char SMS Retriever hash so Android autofills OTP **without** the Google Allow dialog. Default is GetMyPair release keystore hash. |
| `RETURN_OTP_IN_RESPONSE` | `false` | Portal / email OTP testing only (not phone login) |

### Phone OTP behaviour

1. `POST /api/auth/send-otp` always creates a **server-side** OTP (`otp.service`).
2. If `X-Client-Platform: android` or `ios` → `msg91.service` sends **MSG91 Flow SMS**. Response is `{ expiresIn }` only.
3. If `X-Client-Platform: web` → SMS skipped; response includes `{ expiresIn, otp }` for Flutter web Dev OTP.
4. Verify always uses the stored OTP (`POST /api/auth/verify-otp`), never MSG91 verify/OTP APIs.

India DLT: the SMS Flow template must map an approved DLT Template ID + sender ID, and content must match DLT exactly (use `{#var#}` on DLT, `##OTP##` on MSG91).

**API `200` ≠ SMS on the handset.** Check **MSG91 → SMS → Logs** (not OTP Logs) for Delivered / Pending / Failed.

## Portal email OTP (Masteradmin / Repairshops)

| Variable | Default | Notes |
|----------|---------|--------|
| `RESEND_API_KEY` | | Preferred email delivery |
| `RESEND_FROM_EMAIL` | `GetMyPair <onboarding@resend.dev>` | Verified sender |
| `RESEND_SANDBOX_OWNER_EMAIL` | | Sandbox deliverability |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | | Fallback SMTP |
| `MASTER_ADMIN_EMAIL` / `MASTER_ADMIN_PASSWORD` | *(required in production)* | Master account, seeded on start |
| `ADMIN_JWT_EXPIRE` | `12h` | Portal JWT lifetime |

## File storage (S3)

| Variable | Default | Notes |
|----------|---------|-------|
| `AWS_REGION` | `ap-south-1` | Bucket region |
| `AWS_S3_BUCKET` | *(required in production)* | Upload bucket. Empty in development → files saved to `server/uploads`, served at `/uploads` |
| `AWS_S3_PUBLIC_URL` | direct S3 URL | CloudFront/CDN base, e.g. `https://cdn.getmypair.com` |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | | Local dev only — EC2 uses its IAM role |

## Footwear background remover (rembg)

remove.bg shut down on 1 Dec 2026. Cutouts now run on our own rembg service (`bgremover/`, Python) that PM2 starts next to the API on the same EC2 box and that listens on `127.0.0.1:8001` only.

| Variable | Notes |
|----------|--------|
| `BG_REMOVER_URL` | **Required for cutouts.** `http://127.0.0.1:8001` on EC2. Used by `POST /api/articles/remove-background`. |
| `BG_REMOVER_KEY` | **Required for cutouts.** Shared secret sent as `X-Service-Key`. `deploy/scripts/setup-bgremover.sh` generates it. Server-only; never put it in the mobile app or `dart_defines`. |
| `BG_MODEL` | Optional. rembg model, default `isnet-general-use` (`birefnet-general` = finer edges, slower, more RAM). Re-run `setup-bgremover.sh` after changing it so the model is downloaded. |

If either variable is unset or the service is down, that endpoint returns `503` and the mobile app keeps the original photo (soft-fail).

## Google Maps (server)

| Variable | Notes |
|----------|--------|
| `GOOGLE_MAPS_API_KEY` | Server Directions / distance / ETA. Alias: `GOOGLE_MAPS_SERVER_KEY`. Restrict by API + IP in Google Cloud Console. |
| `GOOGLE_MAPS_SERVER_KEY` | Optional alias if `GOOGLE_MAPS_API_KEY` is unset |

**Mobile / web Maps SDK keys are separate** (do not put the unrestricted mobile key only on the server, and do not commit either key):

| Client | Where to set |
|--------|----------------|
| Android | `android/local.properties` → `GOOGLE_MAPS_API_KEY=...` (or env) |
| iOS | `ios/Flutter/Secrets.xcconfig` → `GOOGLE_MAPS_API_KEY=...` |
| Flutter / web | `--dart-define=GOOGLE_MAPS_API_KEY=...` and `web/index.html` script tag |
| Restrict | Android package `com.getmypair.userapp`, iOS bundle ID, HTTP referrers for web; enable Maps SDK / JS API as needed |

## Zoho Payments

See [MODULE_5_PAYMENT.md](MODULE_5_PAYMENT.md) and [ZOHO_OAUTH_SETUP.md](ZOHO_OAUTH_SETUP.md).

| Variable | Notes |
|----------|--------|
| `ZOHO_CLIENT_ID` / `ZOHO_CLIENT_SECRET` / `ZOHO_REFRESH_TOKEN` | OAuth |
| `ZOHO_ACCOUNT_ID` | Payments account |
| `ZOHO_PAYMENTS_BASE_URL` | Default India production URL |
| `ZOHO_WEBHOOK_SECRET` / `ZOHO_SIGNING_KEY` | Webhooks / return URL |
| `ZOHO_PAYMENTS_MOCK` | `true` for local mock |
| Sandbox variants | `ZOHO_SANDBOX_*` |

## Other

| Variable | Notes |
|----------|--------|
| `CLIENT_WEB_URL` | Public site origin (credential emails) |
| `API_PUBLIC_BASE_URL` | Public API base (callbacks) |
| `SETTLEMENT_SCHEDULER_ENABLED` | Default on |
| `SETTLEMENT_SCHEDULER_INTERVAL_MS` | Default 1 hour |
| `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX_REQUESTS` | Unused. There is no global API limiter. The only limit is logins: 15 attempts per hour (`middleware/rateLimit.js`) |

## Example `.env` (see also `server/.env.example`)

```env
NODE_ENV=development
PORT=3000
MONGODB_URI=mongodb+srv://...
JWT_SECRET=dev-secret
JWT_REFRESH_SECRET=dev-refresh-secret

# Footwear BG remover (rembg) — server only (mobile must NOT embed this key)
BG_REMOVER_URL=http://127.0.0.1:8001
BG_REMOVER_KEY=YOUR_SHARED_SECRET

# Google Maps — server Directions / ETA (restrict by API + IP)
GOOGLE_MAPS_API_KEY=YOUR_GOOGLE_MAPS_API_KEY

# Leave empty locally → uploads saved to server/uploads
AWS_S3_BUCKET=

MSG91_AUTH_KEY=your_auth_key
MSG91_FLOW_ID=your_sms_flow_or_template_id
MSG91_OTP_VAR=number
# MSG91_SENDER_ID=YOURHDR   # only if flow sender is FromAPI
# Phone OTP: Android/iOS → MSG91; Flutter web → Dev OTP (X-Client-Platform)
```

## Example production (`server/.env` on EC2)

```env
NODE_ENV=production
API_PUBLIC_BASE_URL=https://api.getmypair.com
MONGODB_URI=mongodb+srv://...
JWT_SECRET=<long random string>
JWT_REFRESH_SECRET=<different long random string>
AWS_REGION=ap-south-1
AWS_S3_BUCKET=getmypair-uploads
AWS_S3_PUBLIC_URL=https://cdn.getmypair.com
MASTER_ADMIN_EMAIL=admin@getmypair.com
MASTER_ADMIN_PASSWORD=<strong password>
MSG91_AUTH_KEY=your_auth_key
MSG91_FLOW_ID=your_sms_flow_or_template_id
MSG91_OTP_VAR=number
BG_REMOVER_URL=http://127.0.0.1:8001
BG_REMOVER_KEY=YOUR_SHARED_SECRET
GOOGLE_MAPS_API_KEY=YOUR_GOOGLE_MAPS_API_KEY
```

The server refuses to start in production without `MONGODB_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `API_PUBLIC_BASE_URL`, `AWS_S3_BUCKET`, `MASTER_ADMIN_EMAIL` and `MASTER_ADMIN_PASSWORD`. Android/iOS use MSG91; Flutter web gets Dev OTP via `X-Client-Platform: web`.
