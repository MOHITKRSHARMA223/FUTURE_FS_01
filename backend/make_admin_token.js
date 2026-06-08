import './src/config/loadEnv.js';
import { signAdminToken } from './src/utils/adminAuth.js';

const token = signAdminToken({ username: process.env.ADMIN_USERNAME || 'admin' });
console.log(token);
