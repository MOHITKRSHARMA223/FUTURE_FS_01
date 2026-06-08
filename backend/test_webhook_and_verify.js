import './src/config/loadEnv.js';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';

const SECRET = process.env.INBOX_WEBHOOK_SECRET;

const payload = {
  fromName: 'Auto Tester',
  fromEmail: 'auto-test@example.com',
  subject: 'Auto test message ' + Date.now(),
  body: 'This is an automated test payload',
  receivedAt: new Date().toISOString(),
};

async function postWebhook() {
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
  return { status: res.status, body: text };
}

async function pollInbox(subject, timeoutMs = 10000) {
  // If ADMIN_TOKEN provided, use admin API to search; otherwise read storage file
  const adminToken = process.env.ADMIN_TOKEN;
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (adminToken) {
      const r = await fetch('http://127.0.0.1:5000/api/inbox?search=' + encodeURIComponent(subject), {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (r.status === 200) {
        const j = await r.json();
        const found = (j.items || []).find((it) => (it.subject || '').includes(subject));
        if (found) return found;
      }
    } else {
      try {
        const root = process.cwd().endsWith('backend') ? process.cwd() : path.join(process.cwd(), 'backend');
        const storagePath = path.join(root, 'storage', 'email-messages', 'index.json');
        const data = await fs.readFile(storagePath, 'utf-8');
        const arr = JSON.parse(data || '[]');
        const found = arr.find((it) => (it.subject || '').includes(subject));
        if (found) return found;
      } catch (e) {
        // ignore read errors and retry
      }
    }
    await new Promise((res) => setTimeout(res, 500));
  }
  throw new Error('Timed out waiting for inbox item');
}

(async () => {
  try {
    console.log('Posting webhook...');
    const p = await postWebhook();
    console.log('Post status', p.status, p.body);
    console.log('Polling inbox for subject...');
    const found = await pollInbox(payload.subject, 15000);
    console.log('Found item:', found.id || found.subject);
  } catch (e) {
    console.error('Test failed:', e.message || e);
    process.exit(1);
  }
})();
