#!/bin/bash

# Configuration
DIR="/home/dote/backups"
TIMESTAMP=$(date +"%Y-%m-%d_%H-%M-%S")
SQL_FILE="db_dump_$TIMESTAMP.sql"
COMPRESSED_FILE="$DIR/$SQL_FILE.gz"

echo "======================================"
echo "Database Backup started at $(date)"
echo "======================================"

# Ensure backup directory exists
mkdir -p "$DIR"

# Cleanup function for automatic safety on exit (handles success, error, and interruption)
cleanup() {
    rm -f "$DIR/$SQL_FILE" "$COMPRESSED_FILE"
}
trap cleanup EXIT

# 1. Database Dump
echo "[1/3] Dumping database..."
docker exec dote_db mysqldump -u root -prootpassword admission_dote > "$DIR/$SQL_FILE"

# 2. Compress Database Dump using gzip (produces a very small, single file)
echo "[2/3] Compressing database dump..."
gzip -f "$DIR/$SQL_FILE"

# 3. Send via Email
echo "[3/3] Sending compressed database backup to recipients..."
/usr/bin/node /home/dote/send_backup.js "$COMPRESSED_FILE"

echo "======================================"
echo "Database Backup finished successfully at $(date)"
echo "======================================"
