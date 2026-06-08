// use global fetch (Node 18+)
import { signAdminToken } from './src/utils/adminAuth.js';

const BASE = 'http://127.0.0.1:5000';

async function run() {
  const payload = { fromName: 'DeleteTester', fromEmail: 'delete@test.local', subject: 'Delete test', body: 'please delete me' };
  const post = await fetch(`${BASE}/api/inbox/webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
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
