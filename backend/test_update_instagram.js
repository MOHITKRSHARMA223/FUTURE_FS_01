import './src/config/loadEnv.js';
import { signAdminToken } from './src/utils/adminAuth.js';

const token = signAdminToken({ username: process.env.ADMIN_USERNAME || 'admin' });
const url = 'http://127.0.0.1:5000/api/contact-info';

async function run() {
  const body = {
    linkedinUrl: 'https://www.linkedin.com/in/mohit-kumar-sharma-155792395',
    githubUrl: 'https://github.com/MOHITKRSHARMA223',
    instagramUrl: 'https://www.instagram.com/example_user',
    email: 'sharmamohitkr223@gmail.com',
    phoneNumber: '+91 8709633424'
  };

  const res = await fetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body)
  });
  const j = await res.json();
  console.log(res.status, j);
}

run().catch(e=>{ console.error(e); process.exit(1); });
