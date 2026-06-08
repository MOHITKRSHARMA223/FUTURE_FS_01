import './src/config/loadEnv.js';
import crypto from 'crypto';

const SECRET = process.env.INBOX_WEBHOOK_SECRET || 'test-secret';

const payload = {
  fromName: 'HMAC Tester',
  fromEmail: 'hmac-test@example.com',
  subject: 'HMAC test message',
  body: 'This is a signed webhook test',
  receivedAt: new Date().toISOString(),
  phone: '+1-555-0101',
  company: 'HMACTestCo'
};

async function run() {
  const raw = JSON.stringify(payload);
  const sig = crypto.createHmac('sha256', SECRET).update(raw).digest('hex');

  const res = await fetch('http://127.0.0.1:5000/api/inbox/webhook', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-inbox-signature': `sha256=${sig}`
    },
    body: raw
  });

  console.log('Status:', res.status);
  console.log(await res.text());
}

run().catch((e)=>{ console.error(e); process.exit(1); });
