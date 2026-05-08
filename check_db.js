const db = require('./server/config/db.config');
async function check() {
  const [rows] = await db.query("SELECT id, student_name, application_no, photo FROM student_master WHERE application_no IS NOT NULL LIMIT 5");
  console.log(JSON.stringify(rows, null, 2));
  process.exit(0);
}
check();
