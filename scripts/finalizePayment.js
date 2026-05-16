#!/usr/bin/env node
/*
  Admin helper: finalize a payment using the same application logic.
  Usage:
    node scripts/finalizePayment.js <studentId> <admissionType|null> <trackingId> <orderId> <amount>

  Example:
    node scripts/finalizePayment.js 7341 "First Year" 114513016710 ORDMP87420R_7341 1.00
*/

const path = require('path');

// Ensure NODE_ENV and require paths work when run from repo root
const repoRoot = path.resolve(__dirname, '..');
process.chdir(repoRoot);

const Student = require('./server/models/student.model');

async function main() {
  const [,, studentId, admissionTypeRaw, trackingId, orderId, amountRaw] = process.argv;
  if (!studentId || !trackingId || !orderId || !amountRaw) {
    console.error('Usage: node scripts/finalizePayment.js <studentId> <admissionType|null> <trackingId> <orderId> <amount>');
    process.exit(1);
  }

  const admissionType = admissionTypeRaw === 'null' ? null : admissionTypeRaw;
  const amount = parseFloat(amountRaw);

  try {
    console.log('Finalizing payment for', { studentId, admissionType, trackingId, orderId, amount });
    const appNo = await Student.submit(Number(studentId), admissionType, trackingId, { orderId, amount });
    console.log('Done — application number:', appNo);
    process.exit(0);
  } catch (err) {
    console.error('Error finalizing payment:', err && err.stack ? err.stack : err);
    process.exit(2);
  }
}

main();
