# Deploy GetMyPair API

Production runs on AWS: EC2 (Node + Nginx + PM2), MongoDB Atlas (Mumbai), S3 + CloudFront, Route 53.
Full setup guide: [DEPLOY_AWS.md](DEPLOY_AWS.md).

Every release (on the EC2 server):

```bash
bash ~/getmypair-api/deploy/scripts/deploy.sh main
```

If the Flutter app gets **404 "Route not found"** on a new endpoint, the server is running an **old build** — run the deploy command above.
