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

mkdir -p "$TEMP_DIR"

# 1. Database Dump
echo "[1/6] Dumping database..."
docker exec dote_db mysqldump -u root -prootpassword admission_dote > "$DIR/$SQL_FILE"

# 2. Create Full Archive (Code + Files + DB Dump)
echo "[2/6] Creating full archive..."
tar -czf "$FULL_ARCHIVE" --exclude="node_modules" --exclude=".git" -C "$APP_DIR" . -C "$DIR" "$SQL_FILE"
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

# 6. Cleanup
echo "[6/6] Cleaning up temp parts and old backups..."
rm -rf "$TEMP_DIR"
find "$DIR" -name "dote_full_backup_*.tar.gz" -mtime +7 -delete

echo "======================================"
echo "Full Encrypted Backup finished at $(date)"
echo "======================================"
