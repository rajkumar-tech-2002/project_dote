#!/bin/bash

# Configuration
DIR="/home/dote/backups"
APP_DIR="/home/dote/dote-app"
TIMESTAMP=$(date +"%Y-%m-%d_%H-%M-%S")
TEMP_DIR="$DIR/parts_$TIMESTAMP"
SQL_FILE="db_dump_$TIMESTAMP.sql"
ZIP_FILE="$DIR/dote_backup_$TIMESTAMP.zip"

echo "======================================"
echo "Full ZIP Backup started at $(date)"
echo "======================================"

mkdir -p "$TEMP_DIR"

# Cleanup function for automatic safety on exit (handles success, error, and interruption)
cleanup() {
    rm -f "$APP_DIR/$SQL_FILE" "$ZIP_FILE"
    if [ -d "$TEMP_DIR" ]; then
        rm -rf "$TEMP_DIR"
    fi
}
trap cleanup EXIT

# 1. Database Dump (saved inside APP_DIR so it's included in the ZIP)
echo "[1/5] Dumping database..."
docker exec dote_db mysqldump -u root -prootpassword admission_dote > "$APP_DIR/$SQL_FILE"

# 2. Create standard ZIP archive of the entire application (including DB dump + uploads)
# We exclude node_modules, .git, and backup directories to keep size small and prevent recursion.
echo "[2/5] Creating standard ZIP archive..."
cd "$APP_DIR"
zip -r "$ZIP_FILE" . \
    -x "node_modules/*" \
    ".git/*" \
    "backups/*" \
    "parts_*/*" \
    "*.zip" \
    "*.part.*"

# Delete the plain SQL file from the app directory now that it is zipped
rm "$APP_DIR/$SQL_FILE"

# 3. Split ZIP archive into 20MB parts (without any encryption)
echo "[3/5] Splitting ZIP archive into 20MB parts..."
split -b 20M "$ZIP_FILE" "$TEMP_DIR/dote_backup_$TIMESTAMP.zip.part."
rm "$ZIP_FILE"

# 4. Send all parts via Email
echo "[4/5] Sending all ZIP parts to recipients..."
/usr/bin/node /home/dote/send_backup.js "$TEMP_DIR"

# 5. Cleanup
echo "[5/5] Cleaning up current temp parts..."
rm -rf "$TEMP_DIR"

echo "======================================"
echo "Full ZIP Backup finished successfully at $(date)"
echo "======================================"
