import fs from 'fs';
import path from 'path';

const storageDir = path.join(process.cwd(), 'storage', 'skills');
const storageFile = path.join(storageDir, 'index.json');

const ensureStorage = () => {
  if (!fs.existsSync(storageDir)) fs.mkdirSync(storageDir, { recursive: true });
  if (!fs.existsSync(storageFile)) fs.writeFileSync(storageFile, JSON.stringify({ skills: [] }, null, 2));
};

export const readAll = () => {
  ensureStorage();
  const raw = fs.readFileSync(storageFile, 'utf8');
  try {
    const parsed = JSON.parse(raw);
    return parsed.skills || [];
  } catch (_e) {
    return [];
  }
};

export const writeAll = (skills) => {
  ensureStorage();
  fs.writeFileSync(storageFile, JSON.stringify({ skills }, null, 2));
};

export const findById = (id) => readAll().find((s) => s.id === id);

export default { readAll, writeAll, findById };
