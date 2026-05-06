const db = require('../config/db.config');

const createRefundRecord = async ({ admin_id, order_id, tracking_id, refund_amount, reason }) => {
  const [result] = await db.query(
    `INSERT INTO refund_records (admin_id, order_id, tracking_id, refund_amount, reason, status) VALUES (?, ?, ?, ?, ?, 'initiated')`,
    [admin_id || null, order_id || null, tracking_id, refund_amount, reason || null]
  );
  return { id: result.insertId };
};

const updateRefundRecord = async (id, updates) => {
  const fields = [];
  const values = [];
  for (const k in updates) {
    fields.push(`${k} = ?`);
    values.push(updates[k]);
  }
  if (fields.length === 0) return 0;
  values.push(id);
  const [result] = await db.query(`UPDATE refund_records SET ${fields.join(', ')} WHERE id = ?`, values);
  return result.affectedRows;
};

module.exports = { createRefundRecord, updateRefundRecord };
