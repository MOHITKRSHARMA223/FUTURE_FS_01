import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import SkillModel from '../src/models/Skill.js';

dotenv.config();

const mongo = process.env.MONGODB_URI;
if (!mongo) {
  console.error('MONGODB_URI not set. Aborting.');
  process.exit(1);
}

const storageFile = path.join(process.cwd(),'storage','skills','index.json');
if (!fs.existsSync(storageFile)) {
  console.error('No skills JSON found at', storageFile);
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(storageFile,'utf8'));

const run = async () => {
  await mongoose.connect(mongo);
  console.log('Connected to Mongo');
  const skills = data.skills || [];
  for (const s of skills) {
    const exists = await SkillModel.findOne({ name: s.name }).exec();
    if (exists) continue;
    const doc = new SkillModel({ name: s.name, category: s.category, icon: s.icon||'', level: s.level||'', order: s.order||0 });
    await doc.save();
    console.log('Inserted', doc._id.toString(), doc.name);
  }
  await mongoose.disconnect();
  console.log('Done');
};

run().catch(e=>{ console.error(e); process.exit(1); });
