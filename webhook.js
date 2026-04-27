const http = require('http');
const { exec } = require('child_process');
const crypto = require('crypto');

const PORT = 9001;
const DEPLOY_SCRIPT = '/home/dote/dote-app/deploy.sh';
// Set this as your webhook secret in GitHub
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || 'dote-deploy-secret-2026';

const verifySignature = (payload, signature) => {
  if (!signature) return false;
  const hmac = crypto.createHmac('sha256', WEBHOOK_SECRET);
  const digest = 'sha256=' + hmac.update(payload).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(signature));
};

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/deploy') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      // Verify GitHub signature
      const sig = req.headers['x-hub-signature-256'];
      if (!verifySignature(body, sig)) {
        console.log(`[${new Date().toISOString()}] ❌ Invalid signature`);
        res.writeHead(401);
        res.end('Unauthorized');
        return;
      }

      try {
        const payload = JSON.parse(body);
        // Only deploy on push to main branch
        if (payload.ref !== 'refs/heads/main') {
          console.log(`[${new Date().toISOString()}] Ignored push to ${payload.ref}`);
          res.writeHead(200);
          res.end('Ignored: not main branch');
          return;
        }

        console.log(`[${new Date().toISOString()}] 🚀 Deploying commit: ${payload.head_commit?.message || 'unknown'}`);
        res.writeHead(200);
        res.end('Deployment triggered');

        // Run deploy script asynchronously
        exec(`bash ${DEPLOY_SCRIPT}`, { timeout: 300000 }, (err, stdout, stderr) => {
          if (err) {
            console.error(`[${new Date().toISOString()}] ❌ Deploy failed:`, err.message);
            console.error(stderr);
          } else {
            console.log(`[${new Date().toISOString()}] ✅ Deploy complete`);
            console.log(stdout);
          }
        });
      } catch (e) {
        console.error('Parse error:', e.message);
        res.writeHead(400);
        res.end('Bad request');
      }
    });
  } else if (req.method === 'GET' && req.url === '/status') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'webhook server running', time: new Date().toISOString() }));
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🔗 Webhook server listening on port ${PORT}`);
  console.log(`   POST /deploy — GitHub webhook endpoint`);
  console.log(`   GET  /status — Health check`);
});
