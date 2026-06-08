import express from 'express';
import {
  getSkills,
  getSkill,
  createSkill,
  updateSkill,
  deleteSkill,
  reorderSkills,
  skillsSSE,
} from '../controllers/skillsController.js';
import { requireAdminAuth } from '../middleware/adminAuth.js';
import multer from 'multer';
import path from 'path';

const uploadDir = path.join(process.cwd(),'storage','skills','icons');
import fs from 'fs';
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
  destination: (req,file,cb)=>{ cb(null, uploadDir); },
  filename: (req,file,cb)=>{ const name = `${Date.now()}-${file.originalname.replace(/\s+/g,'_')}`; cb(null,name); }
});
const upload = multer({ storage });

const router = express.Router();

router.get('/', getSkills);
router.get('/stream', skillsSSE);
router.get('/:id', getSkill);

router.post('/', requireAdminAuth, createSkill);
router.put('/:id', requireAdminAuth, updateSkill);
router.delete('/:id', requireAdminAuth, deleteSkill);
router.patch('/reorder', requireAdminAuth, reorderSkills);

router.post('/upload-icon', requireAdminAuth, upload.single('icon'), (req,res)=>{
  if (!req.file) return res.status(400).json({ message: 'No file' });
  const base = `${req.protocol}://${req.get('host')}`;
  const url = `${base}/storage/skills/icons/${req.file.filename}`;
  res.json({ url });
});

export default router;
