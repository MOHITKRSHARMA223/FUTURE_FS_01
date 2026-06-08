// use global fetch (Node 18+)
import './src/config/loadEnv.js';
import { signAdminToken } from './src/utils/adminAuth.js';
import crypto from 'crypto';

const SECRET = process.env.INBOX_WEBHOOK_SECRET;
const BASE = 'http://127.0.0.1:5000';

async function run() {
  const payload = { fromName: 'DeleteTester', fromEmail: 'delete@test.local', subject: 'Delete test', body: 'please delete me' };
  const rawBody = JSON.stringify(payload);
  const headers = { 'Content-Type': 'application/json' };
  if (SECRET) {
    const sig = crypto.createHmac('sha256', SECRET).update(rawBody).digest('hex');
    headers['x-inbox-signature'] = `sha256=${sig}`;
  }
  const post = await fetch(`${BASE}/api/inbox/webhook`, { method: 'POST', headers: headers, body: rawBody });
  const postText = await post.text();
  console.log('POST:', post.status, postText);
  let id = null;
  try {
    const j = JSON.parse(postText);
    id = j.id;
  } catch (e) {}
  if (!id) { console.error('No id returned'); return; }
  const prefixed = `e_${id}`;
  const token = signAdminToken({ username: process.env.ADMIN_USERNAME || 'admin' });
  const del = await fetch(`${BASE}/api/inbox/${prefixed}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
  console.log('DELETE:', del.status, await del.text());
}

run().catch(e=>{ console.error(e); process.exit(1); });
