#!/bin/bash
# deploy.sh — Auto-deployment script for DOTE Admission Portal
# Triggered by GitHub webhook or manual execution

set -e

APP_DIR="/home/dote/dote-app"
REPO_URL="https://github.com/adminsearchfirst/dote-application-software.git"
LOG_FILE="/home/dote/deploy.log"

echo "========================================" | tee -a "$LOG_FILE"
echo "Deployment started at $(date)" | tee -a "$LOG_FILE"
echo "========================================" | tee -a "$LOG_FILE"

cd "$APP_DIR"

# Pull latest code
echo "[1/4] Pulling latest code..." | tee -a "$LOG_FILE"
git pull origin main 2>&1 | tee -a "$LOG_FILE"

# Rebuild and restart containers
echo "[2/4] Rebuilding Docker images..." | tee -a "$LOG_FILE"
docker compose build --no-cache server client 2>&1 | tee -a "$LOG_FILE"

echo "[3/4] Restarting containers..." | tee -a "$LOG_FILE"
docker compose up -d 2>&1 | tee -a "$LOG_FILE"

# Wait for health checks
echo "[4/4] Waiting for health checks..." | tee -a "$LOG_FILE"
sleep 15

# Verify
SERVER_STATUS=$(curl -s -o /dev/null -w '%{http_code}' http://localhost:5000/health)
CLIENT_STATUS=$(curl -s -o /dev/null -w '%{http_code}' http://localhost:80)

echo "" | tee -a "$LOG_FILE"
echo "=== Deployment Result ===" | tee -a "$LOG_FILE"
echo "Server API: HTTP $SERVER_STATUS" | tee -a "$LOG_FILE"
echo "Frontend:   HTTP $CLIENT_STATUS" | tee -a "$LOG_FILE"

if [ "$SERVER_STATUS" = "200" ] && [ "$CLIENT_STATUS" = "200" ]; then
  echo "✅ Deployment successful!" | tee -a "$LOG_FILE"
else
  echo "❌ Deployment may have issues. Check logs." | tee -a "$LOG_FILE"
  docker compose logs --tail 20 2>&1 | tee -a "$LOG_FILE"
fi

echo "Deployment finished at $(date)" | tee -a "$LOG_FILE"
echo "" | tee -a "$LOG_FILE"
