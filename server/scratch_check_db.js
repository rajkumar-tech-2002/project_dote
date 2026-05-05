const db = require('./config/db.config');

async function check() {
  try {
    const [rows] = await db.query('SELECT ins_status, ins_type_id, ins_male_hostel, ins_female_hostel FROM institution_master LIMIT 5');
    console.log('Sample Data:', rows);
    
    const [counts] = await db.query('SELECT COUNT(*) as count FROM institution_master WHERE ins_status = 1 AND ins_type_id IN (1, 2)');
    console.log('Colleges with status=1 and type_id in (1,2):', counts[0].count);
    
    const [maleHostel] = await db.query("SELECT COUNT(*) as count FROM institution_master WHERE ins_male_hostel = 'Yes'");
    console.log("Colleges with male hostel = 'Yes':", maleHostel[0].count);

    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

check();
