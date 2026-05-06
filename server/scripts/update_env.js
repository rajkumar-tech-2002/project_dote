const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '..', '.env');

if (fs.existsSync(envPath)) {
  let content = fs.readFileSync(envPath, 'utf8');
  if (!content.includes('CCAVENUE_API_URL')) {
    content += '\nCCAVENUE_API_URL=https://api.ccavenue.com/apis/servlet/DoWebTrans\n';
    fs.writeFileSync(envPath, content, 'utf8');
    console.log('CCAVENUE_API_URL successfully added to .env');
  } else {
    console.log('CCAVENUE_API_URL already exists in .env');
  }
} else {
  console.error('.env file not found at:', envPath);
}
