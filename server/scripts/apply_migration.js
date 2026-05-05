const fs = require('fs');
const path = require('path');
const db = require('../config/db.config');

async function applyMigration(file) {
  const sql = fs.readFileSync(file, 'utf8');
  console.log('Applying migration:', path.basename(file));
  try {
    const statements = sql.split(/;\s*\n/).map(s => s.trim()).filter(Boolean);
    for (const stmt of statements) {
      await db.query(stmt);
    }
    console.log('Migration applied successfully.');
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exit(1);
  }
}

const migFile = path.join(__dirname, '..', 'migrations', '20260506_create_refund_records.sql');
applyMigration(migFile).then(() => process.exit(0));
