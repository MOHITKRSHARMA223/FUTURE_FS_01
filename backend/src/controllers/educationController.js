import { randomUUID } from 'crypto';
import { mkdir, readFile, unlink, writeFile } from 'fs/promises';
import path from 'path';
import multer from 'multer';
import mongoose from 'mongoose';
import EducationModel from '../models/Education.js';

const STORAGE_DIR = path.join(process.cwd(), 'storage', 'education');
const LOGOS_DIR = path.join(STORAGE_DIR, 'logos');
const INDEX_FILE = path.join(STORAGE_DIR, 'index.json');

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid image type. Only JPEG, PNG, and WebP allowed.'));
    }
  },
});

const ensureStorage = async () => {
  await mkdir(LOGOS_DIR, { recursive: true });
};

const safeReadJson = async (filePath, fallbackValue) => {
  try {
    const content = await readFile(filePath, 'utf8');
    return JSON.parse(content);
  } catch (error) {
    if (error.code === 'ENOENT') return fallbackValue;
    throw error;
  }
};

const loadEducation = async () => safeReadJson(INDEX_FILE, []);
const saveEducation = async (education) => {
  await ensureStorage();
  await writeFile(INDEX_FILE, JSON.stringify(education, null, 2), 'utf8');
};

const getLogoExtension = (mimeType, originalName) => {
  if (mimeType === 'image/jpeg') return originalName.toLowerCase().endsWith('.jpeg') ? '.jpeg' : '.jpg';
  if (mimeType === 'image/png') return '.png';
  if (mimeType === 'image/webp') return '.webp';
  return path.extname(originalName).toLowerCase() || '';
};

const deleteStoredFile = async (filePath) => {
  await unlink(filePath).catch(() => {});
};

export const educationUploadMiddleware = upload.single('logo');

const toPayload = (edu) => ({
  id: edu.id || edu._id,
  schoolName: edu.schoolName,
  collegeName: edu.collegeName,
  degree: edu.degree,
  branch: edu.branch,
  startYear: edu.startYear,
  endYear: edu.endYear,
  description: edu.description || '',
  logoUrl: edu.logoFileName ? `/api/education/${edu.id || edu._id}/logo` : null,
  order: edu.order,
  createdAt: edu.createdAt,
  updatedAt: edu.updatedAt,
});

const usingDb = () => mongoose.connection && mongoose.connection.readyState === 1;

export const listEducation = async (_req, res, next) => {
  try {
    if (usingDb()) {
      const education = await EducationModel.find({})
        .sort({ order: 1, createdAt: -1 })
        .lean();
      return res.json(education.map(toPayload));
    }
  } catch (e) {
    return next(e);
  }

  try {
    const education = await loadEducation();
    const sorted = education.sort((a, b) => {
      if (a.order !== b.order) return Number(a.order) - Number(b.order);
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
    res.json(sorted.map(toPayload));
  } catch (e) {
    next(e);
  }
};

export const getEducation = async (req, res, next) => {
  try {
    if (usingDb()) {
      const education = await EducationModel.findById(req.params.id).lean();
      if (!education) return res.status(404).json({ message: 'Education record not found' });
      return res.json(toPayload(education));
    }
  } catch (_e) {
    // fallback to file
  }

  try {
    const allEducation = await loadEducation();
    const education = allEducation.find((e) => e.id === req.params.id);
    if (!education) return res.status(404).json({ message: 'Education record not found' });
    res.json(toPayload(education));
  } catch (e) {
    next(e);
  }
};

export const createEducation = async (req, res, next) => {
  const { collegeName, degree, branch, startYear, endYear } = req.body;

  if (!collegeName || !degree || !branch || !startYear || !endYear) {
    return res.status(400).json({
      message: 'Missing required fields: collegeName, degree, branch, startYear, endYear',
    });
  }

  const startYearNum = parseInt(startYear);
  const endYearNum = parseInt(endYear);
  if (isNaN(startYearNum) || isNaN(endYearNum) || startYearNum > endYearNum) {
    return res.status(400).json({ message: 'Invalid years. End year must be after start year.' });
  }

  try {
    if (usingDb()) {
      let logoFileName = '';
      let logoFilePath = '';
      let logoFileType = '';

      if (req.file) {
        const logoId = randomUUID();
        const ext = getLogoExtension(req.file.mimetype, req.file.originalname);
        logoFileName = `${logoId}${ext}`;
        logoFilePath = path.join(LOGOS_DIR, logoFileName);
        logoFileType = req.file.mimetype;

        try {
          await ensureStorage();
          await writeFile(logoFilePath, req.file.buffer);
        } catch (e) {
          return next(e);
        }
      }

      const count = await EducationModel.countDocuments();
      const education = await EducationModel.create({
        collegeName,
        degree,
        branch,
        startYear: startYearNum,
        endYear: endYearNum,
        logoFileName,
        logoFilePath,
        logoFileType,
        order: count + 1,
      });

      return res.status(201).json(toPayload(education));
    }
  } catch (e) {
    return next(e);
  }

  try {
    let logoFileName = '';
    if (req.file) {
      const logoId = randomUUID();
      const ext = getLogoExtension(req.file.mimetype, req.file.originalname);
      logoFileName = `${logoId}${ext}`;
      const logoPath = path.join(LOGOS_DIR, logoFileName);

      await ensureStorage();
      await writeFile(logoPath, req.file.buffer);
    }

    const allEducation = await loadEducation();
    const id = randomUUID();
    const order = allEducation.length ? Math.max(...allEducation.map((e) => e.order || 0)) + 1 : 1;

    const education = {
      id,
      collegeName,
      degree,
      branch,
      startYear: startYearNum,
      endYear: endYearNum,
      logoFileName,
      order,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    allEducation.push(education);
    await saveEducation(allEducation);

    res.status(201).json(toPayload(education));
  } catch (e) {
    next(e);
  }
};

export const updateEducation = async (req, res, next) => {
  const { collegeName, degree, branch, startYear, endYear, removeLogo } = req.body;

  if (startYear || endYear) {
    const sYear = startYear ? parseInt(startYear) : null;
    const eYear = endYear ? parseInt(endYear) : null;
    if ((sYear && isNaN(sYear)) || (eYear && isNaN(eYear))) {
      return res.status(400).json({ message: 'Invalid year values' });
    }
    if (sYear && eYear && sYear > eYear) {
      return res.status(400).json({ message: 'End year must be after start year' });
    }
  }

  try {
    if (usingDb()) {
      const education = await EducationModel.findById(req.params.id);
      if (!education) {
        return res.status(404).json({ message: 'Education record not found' });
      }

      if (collegeName) education.collegeName = collegeName;
      if (degree) education.degree = degree;
      if (branch) education.branch = branch;
      if (startYear) education.startYear = parseInt(startYear);
      if (endYear) education.endYear = parseInt(endYear);

      if (removeLogo && education.logoFilePath) {
        await deleteStoredFile(education.logoFilePath).catch(() => {});
        education.logoFileName = '';
        education.logoFilePath = '';
        education.logoFileType = '';
      }

      if (req.file) {
        if (education.logoFilePath) {
          await deleteStoredFile(education.logoFilePath).catch(() => {});
        }

        const logoId = randomUUID();
        const ext = getLogoExtension(req.file.mimetype, req.file.originalname);
        const logoFileName = `${logoId}${ext}`;
        const logoFilePath = path.join(LOGOS_DIR, logoFileName);

        await writeFile(logoFilePath, req.file.buffer);
        education.logoFileName = logoFileName;
        education.logoFilePath = logoFilePath;
        education.logoFileType = req.file.mimetype;
      }

      await education.save();
      return res.json(toPayload(education));
    }
  } catch (e) {
    if (req.file) await deleteStoredFile(path.join(LOGOS_DIR, req.file.filename)).catch(() => {});
    return next(e);
  }

  try {
    const allEducation = await loadEducation();
    const idx = allEducation.findIndex((e) => e.id === req.params.id);
    if (idx === -1) {
      if (req.file) await deleteStoredFile(path.join(LOGOS_DIR, req.file.filename)).catch(() => {});
      return res.status(404).json({ message: 'Education record not found' });
    }

    const education = allEducation[idx];

    if (collegeName) education.collegeName = collegeName;
    if (degree) education.degree = degree;
    if (branch) education.branch = branch;
    if (startYear) education.startYear = parseInt(startYear);
    if (endYear) education.endYear = parseInt(endYear);

    if (removeLogo && education.logoFileName) {
      const logoPath = path.join(LOGOS_DIR, education.logoFileName);
      await deleteStoredFile(logoPath).catch(() => {});
      education.logoFileName = '';
    }

    if (req.file) {
      if (education.logoFileName) {
        const oldLogoPath = path.join(LOGOS_DIR, education.logoFileName);
        await deleteStoredFile(oldLogoPath).catch(() => {});
      }

      const logoId = randomUUID();
      const ext = getLogoExtension(req.file.mimetype, req.file.originalname);
      education.logoFileName = `${logoId}${ext}`;
    }

    education.updatedAt = new Date().toISOString();
    allEducation[idx] = education;
    await saveEducation(allEducation);

    res.json(toPayload(education));
  } catch (e) {
    next(e);
  }
};

export const deleteEducation = async (req, res, next) => {
  try {
    if (usingDb()) {
      const education = await EducationModel.findById(req.params.id);
      if (!education) return res.status(404).json({ message: 'Education record not found' });

      if (education.logoFilePath) {
        await deleteStoredFile(education.logoFilePath).catch(() => {});
      }

      await EducationModel.findByIdAndDelete(req.params.id);
      return res.json({ message: 'Education record deleted' });
    }
  } catch (e) {
    return next(e);
  }

  try {
    const allEducation = await loadEducation();
    const idx = allEducation.findIndex((e) => e.id === req.params.id);
    if (idx === -1) return res.status(404).json({ message: 'Education record not found' });

    const education = allEducation[idx];
    if (education.logoFileName) {
      const logoPath = path.join(LOGOS_DIR, education.logoFileName);
      await deleteStoredFile(logoPath).catch(() => {});
    }

    allEducation.splice(idx, 1);
    await saveEducation(allEducation);

    res.json({ message: 'Education record deleted' });
  } catch (e) {
    next(e);
  }
};

export const reorderEducation = async (req, res, next) => {
  const { orderedIds } = req.body;
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return res.status(400).json({ message: 'orderedIds array required' });
  }

  try {
    if (usingDb()) {
      for (let i = 0; i < orderedIds.length; i++) {
        await EducationModel.findByIdAndUpdate(orderedIds[i], { order: i + 1 });
      }

      const education = await EducationModel.find({})
        .sort({ order: 1, createdAt: -1 })
        .lean();
      return res.json(education.map(toPayload));
    }
  } catch (e) {
    return next(e);
  }

  try {
    const allEducation = await loadEducation();

    const updatedEducation = [];
    for (let i = 0; i < orderedIds.length; i++) {
      const edu = allEducation.find((e) => e.id === orderedIds[i]);
      if (edu) {
        edu.order = i + 1;
        updatedEducation.push(edu);
      }
    }

    await saveEducation(updatedEducation);
    res.json(updatedEducation.map(toPayload));
  } catch (e) {
    next(e);
  }
};

export const getEducationLogo = async (req, res, next) => {
  try {
    if (usingDb()) {
      const education = await EducationModel.findById(req.params.id).lean();
      if (!education || !education.logoFilePath) {
        return res.status(404).json({ message: 'Logo not found' });
      }

      res.type(education.logoFileType);
      res.sendFile(education.logoFilePath);
      return;
    }
  } catch (_e) {
    // fallback to file
  }

  try {
    const allEducation = await loadEducation();
    const education = allEducation.find((e) => e.id === req.params.id);
    if (!education || !education.logoFileName) {
      return res.status(404).json({ message: 'Logo not found' });
    }

    const logoPath = path.join(LOGOS_DIR, education.logoFileName);
    res.type(education.logoFileType || 'image/png');
    res.sendFile(logoPath);
  } catch (e) {
    next(e);
  }
};
