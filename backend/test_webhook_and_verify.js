import fs from 'fs/promises';
import path from 'path';

const payload = {
  fromName: 'Auto Tester',
  fromEmail: 'auto-test@example.com',
  subject: 'Auto test message ' + Date.now(),
  body: 'This is an automated test payload',
  receivedAt: new Date().toISOString(),
};

async function postWebhook() {
  const res = await fetch('http://127.0.0.1:5000/api/inbox/webhook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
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
        const storagePath = path.join(process.cwd(), 'storage', 'email-messages', 'index.json');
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
