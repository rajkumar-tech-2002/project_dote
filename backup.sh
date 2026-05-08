#!/bin/bash

# Configuration
DIR="/home/dote/backups"
TIMESTAMP=$(date +"%Y-%m-%d_%H-%M-%S")
SQL_FILE="db_dump_$TIMESTAMP.sql"
COMPRESSED_FILE=""

echo "======================================"
echo "Database Backup started at $(date)"
echo "======================================"

# Ensure backup directory exists
mkdir -p "$DIR"

# Cleanup function for automatic safety on exit (handles success, error, and interruption)
cleanup() {
    rm -f "$DIR/$SQL_FILE" "$DIR/db_backup_$TIMESTAMP.zip"
}
trap cleanup EXIT

# 1. Database Dump
echo "[1/3] Dumping database..."
docker exec dote_db mysqldump -u root -prootpassword admission_dote > "$DIR/$SQL_FILE"

# 2. Compress Database Dump using standard ZIP format (universally openable on Windows/Mac with a double-click)
echo "[2/3] Compressing database dump..."
if command -v zip &> /dev/null; then
    # -j option stores just the file, not the full directory path
    zip -j "$DIR/db_backup_$TIMESTAMP.zip" "$DIR/$SQL_FILE"
    COMPRESSED_FILE="$DIR/db_backup_$TIMESTAMP.zip"
else
    # Fallback to plain .sql if zip utility is not installed on the server
    echo "zip command not found, sending plain .sql file..."
    COMPRESSED_FILE="$DIR/$SQL_FILE"
fi

# 3. Send via Email
echo "[3/3] Sending database backup to recipients..."
/usr/bin/node /home/dote/send_backup.js "$COMPRESSED_FILE"

echo "======================================"
echo "Database Backup finished successfully at $(date)"
echo "======================================"
