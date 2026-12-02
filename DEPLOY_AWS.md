# GetMyPair API — AWS deployment (fresh start)

Target: **EC2 (Node + Nginx + PM2)**, **MongoDB Atlas on AWS Mumbai**, **S3 + CloudFront** for files, **Route 53** for DNS.
Region everywhere: **ap-south-1 (Mumbai)**.

This is a fresh start: new empty database, new file storage. Nothing is copied from Render/Cloudinary.

---

## 0. Before you start

- [ ] **Render auto-deploy OFF.** Render dashboard → service → Settings → **Auto-Deploy: No**. The new code needs S3 and refuses to start in production without the AWS variables, so Render must stay on its current build while old app versions still use it.
- [ ] Copy the third-party keys you still need from Render → Environment (MSG91, Zoho, remove.bg, Google Maps, Resend). Database and Cloudinary values are not needed.
- [ ] Domain used in this guide: `api.getmypair.com` (API) and `cdn.getmypair.com` (files).

## 1. MongoDB Atlas — new cluster

1. Atlas → **Create** → **Dedicated M10** (M0 only for testing) → **AWS** → **Mumbai (ap-south-1)** → name `getmypair-prod`.
2. Create a database user with a new strong password.
3. **Connect** → Drivers → copy the `mongodb+srv://...` string. Add a database name before `?`, e.g. `...mongodb.net/getmypair?retryWrites=true&w=majority`.
4. Network Access: add the EC2 Elastic IP in step 5.

Collections and indexes are created automatically on first start. The master admin account is seeded from `MASTER_ADMIN_EMAIL` / `MASTER_ADMIN_PASSWORD`.

> DocumentDB instead of Atlas: set `MONGODB_TLS_CA_FILE=/home/ubuntu/global-bundle.pem` (download from `https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem`). Atlas is recommended — DocumentDB is not fully MongoDB-compatible.

## 2. S3 bucket

S3 → **Create bucket**
- Name: `getmypair-uploads` (globally unique — adjust if taken)
- Region: **ap-south-1**
- Object Ownership: **ACLs disabled**
- **Block all public access: ON**
- Default encryption: SSE-S3

## 3. CloudFront (fast file delivery)

1. ACM → region **us-east-1 (N. Virginia)** → **Request certificate** → `cdn.getmypair.com` → DNS validation → create the CNAME record.
2. CloudFront → **Create distribution**
   - Origin: the S3 bucket → **Origin access control (OAC)** → create new
   - Viewer protocol policy: **Redirect HTTP to HTTPS**
   - Cache policy: **CachingOptimized**, Compress objects: **Yes**
   - Price class: **North America, Europe, Asia, Middle East, and Africa**
   - Alternate domain name: `cdn.getmypair.com` + the ACM certificate
3. CloudFront shows a bucket policy → **Copy policy** → S3 bucket → Permissions → Bucket policy → paste → Save.

## 4. IAM role for EC2

1. IAM → Policies → Create → JSON → name `GetMyPairUploadsAccess`:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::getmypair-uploads/*"
    }
  ]
}
```

2. IAM → Roles → Create → trusted entity **EC2** → attach `GetMyPairUploadsAccess` → name `getmypair-api-ec2`.

## 5. EC2 instance

1. EC2 → **Launch instance**
   - AMI: **Ubuntu Server 24.04 LTS**
   - Type: **t3.small** (t3.medium for more traffic)
   - Key pair: create and download the `.pem`
   - Storage: **30 GB gp3**
   - Advanced details → IAM instance profile: **getmypair-api-ec2**
2. Security group:

   | Port | Source |
   |------|--------|
   | 22   | My IP |
   | 80   | Anywhere (IPv4 + IPv6) |
   | 443  | Anywhere (IPv4 + IPv6) |

3. EC2 → **Elastic IPs** → Allocate → Associate with the instance.
4. Atlas → Network Access → add the Elastic IP.

## 6. Bootstrap the server

```bash
ssh -i getmypair.pem ubuntu@<ELASTIC_IP>

ssh-keygen -t ed25519 -C "ec2-getmypair-api" -f ~/.ssh/id_ed25519 -N ""
cat ~/.ssh/id_ed25519.pub     # GitHub → repo → Settings → Deploy keys → Add (read-only)
git clone git@github.com:Get-My-Pair/getmypair-api.git ~/getmypair-api

sudo bash ~/getmypair-api/deploy/scripts/setup-ec2.sh api.getmypair.com
```

Installs Node 24 LTS, PM2 (log rotation + start on boot), Nginx, Certbot and 2 GB swap.

## 7. Production `.env`

```bash
nano ~/getmypair-api/server/.env
chmod 600 ~/getmypair-api/server/.env
```

```env
NODE_ENV=production
API_PUBLIC_BASE_URL=https://api.getmypair.com
CORS_ORIGIN=*

MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/getmypair?retryWrites=true&w=majority

# generate each with: openssl rand -hex 48
JWT_SECRET=
JWT_REFRESH_SECRET=

AWS_REGION=ap-south-1
AWS_S3_BUCKET=getmypair-uploads
AWS_S3_PUBLIC_URL=https://cdn.getmypair.com

MASTER_ADMIN_EMAIL=
MASTER_ADMIN_PASSWORD=

MSG91_AUTH_KEY=
MSG91_FLOW_ID=
MSG91_OTP_VAR=number
# Footwear background remover — filled in automatically by setup-bgremover.sh (step 8)
BG_REMOVER_URL=
BG_REMOVER_KEY=
GOOGLE_MAPS_API_KEY=
RESEND_API_KEY=
RESEND_FROM_EMAIL=GetMyPair <noreply@getmypair.com>

# Zoho Payments (see server/docs/ZOHO_OAUTH_SETUP.md)
ZOHO_CLIENT_ID=
ZOHO_CLIENT_SECRET=
ZOHO_REFRESH_TOKEN=
ZOHO_ACCOUNT_ID=
ZOHO_WEBHOOK_SECRET=
ZOHO_SIGNING_KEY=
ZOHO_REDIRECT_URI=https://api.getmypair.com/api/payment/callback
ZOHO_PAYMENT_RETURN_URL=https://api.getmypair.com/api/payment/callback
```

- Without `AWS_S3_BUCKET`, `MASTER_ADMIN_*`, `API_PUBLIC_BASE_URL`, `MONGODB_URI` or the JWT secrets, the server refuses to start.
- Don't add `PORT`, `HOST`, `TRUST_PROXY` (PM2 sets them) or AWS access keys (the IAM role is used).

## 8. First deploy

Footwear photo cutouts run on a small Python rembg service on the same box (PM2, `127.0.0.1:8001`, not reachable from outside). Install it once, before the first deploy:

```bash
bash ~/getmypair-api/deploy/scripts/setup-bgremover.sh
```

This installs rembg and the model, then writes `BG_REMOVER_URL` and a generated `BG_REMOVER_KEY` into `server/.env`. It takes several minutes on a small instance.

```bash
bash ~/getmypair-api/deploy/scripts/deploy.sh main
pm2 status                                  # getmypair-api + getmypair-bgremover
curl http://127.0.0.1:3000/health/ready     # "database":"connected"
curl http://127.0.0.1:8001/health           # "ok":true  (rembg)
curl http://<ELASTIC_IP>/health             # through Nginx
```

Next releases: run the same `deploy.sh` command (zero downtime for the API; the rembg service restarts in a few seconds).

> **Instance size:** use **t3.medium (4 GB)** if you enable cutouts. On t3.small (2 GB) the model plus the Node workers is tight even with swap. Cutouts run one at a time, so the API stays responsive; set `PM2_INSTANCES=1` to leave more room.

## 9. Route 53 + HTTPS

1. Route 53 → Hosted zones → Create `getmypair.com`.
   If the domain's DNS is managed elsewhere today, **first copy every existing record** (website, **MX**, **TXT/DKIM** for Resend/Zoho, verifications) into Route 53, then switch nameservers at the registrar. Or keep the current DNS provider and only add the two records below there.
2. Records:
   - `api.getmypair.com` → **A** → Elastic IP (TTL 300)
   - `cdn.getmypair.com` → **A (Alias)** → CloudFront distribution
3. When `nslookup api.getmypair.com` returns the Elastic IP:

```bash
sudo certbot --nginx -d api.getmypair.com --redirect -m ranjith.kumar@getmypair.com --agree-tos -n
curl https://api.getmypair.com/health
```

## 10. Go live

1. **Zoho** → Payments Developer Space → webhook URL `https://api.getmypair.com/api/payment/webhook/zoho`. Zoho API Console → your client → add redirect URI `https://api.getmypair.com/api/payment/callback`.
2. **Apps** → API base URL `https://api.getmypair.com`:
   - `getmypair-mobile/gmp/lib/core/constants/app_constants.dart` → `defaultApiBaseUrl` → new Android/iOS release
   - `client/client/src/config.js` and `vite.config.js` → redeploy web
3. Test: sign up, upload a profile photo (URL must start with `https://cdn.getmypair.com/`), create a service request, make a sandbox payment, log in to the master admin portal.
4. Render keeps serving old app versions with the old database. Once users are on the new build (force update), delete the Render service, the old Atlas cluster and the Cloudinary account.

## 11. Hardening

- Atlas → Backup → enable continuous cloud backup.
- S3 → enable **Versioning** + lifecycle rule to expire noncurrent versions after 30 days.
- CloudWatch alarms: EC2 `StatusCheckFailed`, `CPUUtilization > 80%`. Route 53 health check on `https://api.getmypair.com/health/ready`.
- After it works: EC2 → Instance → Image → **Create image** (fast rebuild).
- Old secrets (MongoDB URI, MSG91 key, master admin password) were committed in `env.js` history — don't reuse them on AWS.

---

## Backend summary

| Area | What it does |
|------|--------------|
| `src/config/storage.js` | All uploads/deletes. S3 with year-long cache headers in production; `server/uploads` on local disk in development when no bucket is set. |
| `src/utils/imageOptimizer.js` | `sharp` resize + compress before upload: profiles ≤500px, articles ≤1200px, proofs ≤1600px, KYC docs ≤2500px. EXIF rotation applied, GPS metadata stripped. |
| Controllers | Upload first, then delete the old file. Drop Box / Recycler photos stored as files, not base64 in MongoDB. Upload responses return `fileKey` (storage key). |
| `src/config/env.js` | No hardcoded credentials; production requires DB, JWT, S3, API URL and master admin settings. |
| `src/config/db.js` | Connection pool, timeouts, startup retries, optional DocumentDB TLS. |
| `src/server.js` | Graceful shutdown, PM2 ready signal, Nginx-friendly keep-alive, one-time jobs on a single PM2 worker. |
| `src/app.js` | `TRUST_PROXY`, `/health/ready` (checks MongoDB). |
| `ecosystem.config.js`, `deploy/` | PM2 cluster config, Nginx site, `setup-ec2.sh`, `deploy.sh`. |
