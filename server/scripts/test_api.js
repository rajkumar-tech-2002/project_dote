const dotenv = require('dotenv');
const path = require('path');
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const { encrypt, decrypt } = require('../utils/ccavutil');
const axios = require('axios');

const workingKey = process.env.CCAVENUE_WORKING_KEY;
const accessCode = process.env.CCAVENUE_ACCESS_CODE;

async function f() {
  console.log('Using Working Key:', workingKey ? 'Loaded' : 'Missing');
  console.log('Using Access Code:', accessCode ? 'Loaded' : 'Missing');
  
  const encRequest = encrypt(JSON.stringify({}), workingKey);
  const ccavApiUrl = 'https://api.ccavenue.com/apis/servlet/DoWebTrans';
  
  const params = new URLSearchParams({
    enc_request: encRequest,
    access_code: accessCode,
    command: 'getPendingOrders',
    request_type: 'JSON',
    response_type: 'JSON',
    version: '1.0'
  });
  
  try {
    const response = await axios.post(ccavApiUrl, params.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    });
    console.log('Raw response:', response.data);
  } catch (err) {
    console.error('Request failed:', err.message);
  }
}

f().catch(console.error);
