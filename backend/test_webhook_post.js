import './src/config/loadEnv.js';
import crypto from 'crypto';

const SECRET = process.env.INBOX_WEBHOOK_SECRET;

(async () => {
  const fetch = global.fetch || (await import('node-fetch')).default;
  const payload = {
    fromName: 'Test Sender',
    fromEmail: 'test@example.com',
    subject: 'Hello from test',
    body: 'This is a test webhook message',
    receivedAt: new Date().toISOString(),
    phone: '+1-555-0100',
    company: 'TestCo',
  };

  try {
    const rawBody = JSON.stringify(payload);
    const headers = { 'Content-Type': 'application/json' };
    if (SECRET) {
      const sig = crypto.createHmac('sha256', SECRET).update(rawBody).digest('hex');
      headers['x-inbox-signature'] = `sha256=${sig}`;
    }
    const res = await fetch('http://127.0.0.1:5000/api/inbox/webhook', {
      method: 'POST',
      headers: headers,
      body: rawBody,
    });
    const text = await res.text();
    console.log('Status:', res.status);
    console.log(text);
  } catch (err) {
    console.error('Error posting webhook:', err.message || err);
  }
})();
