#!/bin/bash

# Configuration
DIR="/home/dote/backups"
APP_DIR="/home/dote/dote-app"
TIMESTAMP=$(date +"%Y-%m-%d_%H-%M-%S")
TEMP_DIR="$DIR/parts_$TIMESTAMP"
SQL_FILE="db_dump_$TIMESTAMP.sql"
FULL_ARCHIVE="$DIR/dote_full_backup_$TIMESTAMP.tar.gz"
ENCRYPTED_FILE="$DIR/dote_full_backup_$TIMESTAMP.enc"

echo "======================================"
echo "Full Encrypted Backup started at $(date)"
echo "======================================"

# Ensure the backup directory exists
mkdir -p "$TEMP_DIR"

# Cleanup function for automatic safety on exit (handles success, error, and interruption)
cleanup() {
    echo "[Cleanup] Cleaning up temporary staging files..."
    rm -f "$DIR/$SQL_FILE" "$FULL_ARCHIVE" "$ENCRYPTED_FILE"
    # Only remove TEMP_DIR if it still exists (it might have been deleted in step 6)
    if [ -d "$TEMP_DIR" ]; then
        rm -rf "$TEMP_DIR"
    fi
}
trap cleanup EXIT

# Pre-emptive cleanup: Remove any leftover temporary files from previous failed runs (older than 1 day)
echo "Pre-emptively cleaning up leftover files from previous failed runs..."
find "$DIR" -name "parts_*" -type d -mtime +1 -exec rm -rf {} + 2>/dev/null || true
find "$DIR" -name "dote_full_backup_*.enc" -mtime +1 -delete 2>/dev/null || true
find "$DIR" -name "dote_full_backup_*.tar.gz" -mtime +1 -delete 2>/dev/null || true
find "$DIR" -name "db_dump_*.sql" -mtime +1 -delete 2>/dev/null || true

# 1. Database Dump
echo "[1/6] Dumping database..."
docker exec dote_db mysqldump -u root -prootpassword admission_dote > "$DIR/$SQL_FILE"

# 2. Create Full Archive (Code + Files + DB Dump)
# CRITICAL: We explicitly exclude any backups, parts, and archive files to prevent recursive backup accumulation.
echo "[2/6] Creating full archive..."
tar -czf "$FULL_ARCHIVE" \
    --exclude="node_modules" \
    --exclude=".git" \
    --exclude="backups" \
    --exclude="parts_*" \
    --exclude="*.tar.gz" \
    --exclude="*.enc" \
    --exclude="*.sql" \
    --exclude="*.part.*" \
    -C "$APP_DIR" . -C "$DIR" "$SQL_FILE"

# Delete the plain SQL file as soon as it is archived
rm "$DIR/$SQL_FILE"

# 3. Encrypt Archive (Password: dote2026)
echo "[3/6] Encrypting archive with AES-256..."
openssl enc -aes-256-cbc -salt -pbkdf2 -pass pass:dote2026 -in "$FULL_ARCHIVE" -out "$ENCRYPTED_FILE"
rm "$FULL_ARCHIVE"

# 4. Split into 20MB parts
echo "[4/6] Splitting encrypted archive into 20MB parts..."
split -b 20M "$ENCRYPTED_FILE" "$TEMP_DIR/dote_full_backup_$TIMESTAMP.part."
rm "$ENCRYPTED_FILE"

# 5. Send all parts via Email
echo "[5/6] Sending all encrypted parts to recipients..."
/usr/bin/node /home/dote/send_backup.js "$TEMP_DIR"

# 6. Cleanup (Explicitly delete current run's temp parts folder)
echo "[6/6] Cleaning up current temp parts..."
rm -rf "$TEMP_DIR"

echo "======================================"
echo "Full Encrypted Backup finished at $(date)"
echo "======================================"

