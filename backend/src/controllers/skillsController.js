import { readAll, writeAll } from '../utils/skillsStore.js';
import crypto from 'crypto';
import SkillModel from '../models/Skill.js';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

const categories = ['Frontend','Backend','Programming Languages','Databases','Tools & Technologies'];

const auditLog = (admin, action, detail) => {
  try {
    const dir = path.join(process.cwd(),'storage','skills');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const entry = { time: new Date().toISOString(), admin: admin?.username||'unknown', action, detail };
    fs.appendFileSync(path.join(dir,'audit.log'), JSON.stringify(entry) + '\n');
  } catch (_e) {}
};

const usingDb = () => mongoose.connection && mongoose.connection.readyState === 1;

export const getSkills = async (req, res) => {
  try {
    if (usingDb()) {
      let skills = await SkillModel.find({}).sort({ order: 1 }).lean();
      skills = skills.map(s => ({ ...s, id: String(s._id) }));
      return res.json({ skills, categories });
    }
  } catch (_) {}
  const skills = readAll().sort((a,b)=> (a.order||0)-(b.order||0));
  res.json({ skills, categories });
};

export const getSkill = async (req, res) => {
  try {
    if (usingDb()) {
      const skill = await SkillModel.findById(req.params.id).lean();
      if (!skill) return res.status(404).json({ message: 'Not found' });
      return res.json({ ...skill, id: String(skill._id) });
    }
  } catch (_) {}
  const skill = readAll().find(s=>s.id===req.params.id);
  if (!skill) return res.status(404).json({ message: 'Not found' });
  res.json(skill);
};

export const createSkill = async (req, res) => {
  const { name, category, icon, level } = req.body;
  if (!name || !category) return res.status(400).json({ message: 'Name and category required' });
  if (!categories.includes(category)) return res.status(400).json({ message: 'Invalid category' });

  try {
    if (usingDb()) {
      const count = await SkillModel.countDocuments();
      const skill = await SkillModel.create({ name, category, icon: icon||'', level: level||'', order: count+1 });
      auditLog(req.admin, 'create', { id: skill._id, name: skill.name });
      if (global.__skillsSSE && global.__skillsSSE.broadcast) global.__skillsSSE.broadcast();
      return res.status(201).json({ ...skill.toObject(), id: String(skill._id) });
    }
  } catch (e) {
    // fallthrough
  }

  const skills = readAll();
  const id = crypto.randomUUID();
  const order = skills.length ? Math.max(...skills.map(s=>s.order||0))+1 : 1;
  const skill = { id, name, category, icon: icon||'', level: level||'', order };
  skills.push(skill);
  writeAll(skills);
  auditLog(req.admin, 'create', { id: skill.id, name: skill.name });
  if (global.__skillsSSE && global.__skillsSSE.broadcast) global.__skillsSSE.broadcast();
  res.status(201).json(skill);
};

export const updateSkill = async (req, res) => {
  const { name, category, icon, level } = req.body;
  if (category && !categories.includes(category)) return res.status(400).json({ message: 'Invalid category' });

  try {
    if (usingDb()) {
      const skill = await SkillModel.findById(req.params.id);
      if (!skill) return res.status(404).json({ message: 'Not found' });
      skill.name = name ?? skill.name;
      skill.category = category ?? skill.category;
      skill.icon = icon ?? skill.icon;
      skill.level = level ?? skill.level;
      await skill.save();
      auditLog(req.admin, 'update', { id: skill._id, name: skill.name });
      if (global.__skillsSSE && global.__skillsSSE.broadcast) global.__skillsSSE.broadcast();
      return res.json({ ...skill.toObject(), id: String(skill._id) });
    }
  } catch (e) {
    // fallthrough
  }

  const skills = readAll();
  const idx = skills.findIndex(s=>s.id===req.params.id);
  if (idx === -1) return res.status(404).json({ message: 'Not found' });
  const skill = skills[idx];
  skill.name = name ?? skill.name;
  skill.category = category ?? skill.category;
  skill.icon = icon ?? skill.icon;
  skill.level = level ?? skill.level;
  skills[idx] = skill;
  writeAll(skills);
  auditLog(req.admin, 'update', { id: skill.id, name: skill.name });
  if (global.__skillsSSE && global.__skillsSSE.broadcast) global.__skillsSSE.broadcast();
  res.json(skill);
};

export const deleteSkill = async (req, res) => {
  try {
    if (usingDb()) {
      const skill = await SkillModel.findByIdAndDelete(req.params.id);
      if (!skill) return res.status(404).json({ message: 'Not found' });
      auditLog(req.admin, 'delete', { id: skill._id, name: skill.name });
      if (global.__skillsSSE && global.__skillsSSE.broadcast) global.__skillsSSE.broadcast();
      return res.json({ deleted: String(skill._id) });
    }
  } catch (e) {}

  let skills = readAll();
  const idx = skills.findIndex(s=>s.id===req.params.id);
  if (idx === -1) return res.status(404).json({ message: 'Not found' });
  const [removed] = skills.splice(idx,1);
  // reindex orders
  skills = skills.map((s,i)=>({...s, order:i+1}));
  writeAll(skills);
  auditLog(req.admin, 'delete', { id: removed.id, name: removed.name });
  if (global.__skillsSSE && global.__skillsSSE.broadcast) global.__skillsSSE.broadcast();
  res.json({ deleted: removed.id });
};

export const reorderSkills = async (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids)) return res.status(400).json({ message: 'ids array required' });
  try {
    if (usingDb()) {
      // update order according to ids
      for (let i=0;i<ids.length;i++) {
        const id = ids[i];
        await SkillModel.findByIdAndUpdate(id, { order: i+1 }).exec();
      }
      auditLog(null, 'reorder', { ids });
      if (global.__skillsSSE && global.__skillsSSE.broadcast) global.__skillsSSE.broadcast();
      return res.json({ ok:true });
    }
  } catch (e) {}

  const skills = readAll();
  const map = Object.fromEntries(skills.map(s=>[s.id,s]));
  const reordered = ids.map((id,i)=>({ ...(map[id]||{id,name:'',category:'Frontend',icon:'',level:'',order:i+1}), order:i+1 }));
  // append any missing skills at end
  skills.forEach(s=>{ if (!ids.includes(s.id)) reordered.push(s); });
  writeAll(reordered);
  if (global.__skillsSSE && global.__skillsSSE.broadcast) global.__skillsSSE.broadcast();
  res.json({ ok:true });
};

export const skillsSSE = (req, res) => {
  res.setHeader('Content-Type','text/event-stream');
  res.setHeader('Cache-Control','no-cache');
  res.setHeader('Connection','keep-alive');
  res.flushHeaders && res.flushHeaders();

  const send = async () => {
    try {
      let skills = [];
      if (usingDb()) {
        skills = await SkillModel.find({}).sort({ order: 1 }).lean();
        skills = skills.map(s => ({ ...s, id: String(s._id) }));
      } else {
        skills = readAll().sort((a,b)=> (a.order||0)-(b.order||0));
      }
      res.write(`event: skills-updated\n`);
      res.write(`data: ${JSON.stringify({ skills })}\n\n`);
    } catch (e) {
      // ignore
    }
  };

  // send initial
  send();

  const onBroadcast = () => send();
  global.__skillsSSE = global.__skillsSSE || {};
  global.__skillsSSE.broadcast = onBroadcast;

  req.on('close', () => {
    // clear the broadcast if needed
    if (global.__skillsSSE && global.__skillsSSE.broadcast === onBroadcast) delete global.__skillsSSE.broadcast;
  });
};

export default { getSkills, getSkill, createSkill, updateSkill, deleteSkill, reorderSkills, skillsSSE };
