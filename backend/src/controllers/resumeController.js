import multer from "multer";
import { randomUUID } from "crypto";
import { createReadStream } from "fs";
import { mkdir, readFile, stat, unlink, writeFile } from "fs/promises";
import path from "path";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const STORAGE_DIR = path.join(process.cwd(), "storage", "resumes");
const INDEX_FILE = path.join(STORAGE_DIR, "index.json");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
});

const ensureStorage = async () => {
  await mkdir(STORAGE_DIR, { recursive: true });
};

const safeReadJson = async (filePath, fallbackValue) => {
  try {
    const content = await readFile(filePath, "utf8");
    return JSON.parse(content);
  } catch (error) {
    if (error.code === "ENOENT") {
      return fallbackValue;
    }

    throw error;
  }
};

const loadIndex = async () => safeReadJson(INDEX_FILE, []);

const saveIndex = async (resumes) => {
  await ensureStorage();
  await writeFile(INDEX_FILE, JSON.stringify(resumes, null, 2), "utf8");
};

const resolveLatest = (resumes) =>
  resumes.slice().sort((left, right) => new Date(right.uploadedAt) - new Date(left.uploadedAt))[0] || null;

const toResumePayload = (resume) => ({
  id: resume._id,
  originalName: resume.originalName,
  mimeType: resume.mimeType,
  size: resume.size,
  uploadedAt: resume.createdAt,
  downloadUrl: `/api/resume/${resume.id}/download`,
  viewUrl: `/api/resume/${resume.id}/view`,
});

const buildError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

export const resumeUploadMiddleware = upload.single("resumeFile");

export const getLatestResume = async (_req, res, next) => {
  try {
    const resumes = await loadIndex();
    const latestResume = resolveLatest(resumes);

    if (!latestResume) {
      return res.status(200).json({ resume: null });
    }

    return res.status(200).json({ resume: latestResume });
  } catch (error) {
    return next(error);
  }
};

export const listResumes = async (_req, res, next) => {
  try {
    const resumes = await loadIndex();
    const sortedResumes = resumes.sort((left, right) => new Date(right.uploadedAt) - new Date(left.uploadedAt));

    return res.status(200).json({
      resumes: sortedResumes.map((resume, index) => ({
        ...resume,
        isLatest: index === 0,
      })),
    });
  } catch (error) {
    return next(error);
  }
};

export const uploadResume = async (req, res, next) => {
  try {
    const file = req.file;

    if (!file) {
      throw buildError("Please choose a PDF, DOC, or DOCX file to upload.");
    }

    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw buildError("Only PDF, DOC, and DOCX files are allowed.");
    }

    await ensureStorage();
    const extension = path.extname(file.originalname).toLowerCase() || (file.mimetype === "application/pdf" ? ".pdf" : "");
    const storedName = `${Date.now()}-${randomUUID()}${extension}`;
    const storedPath = path.join(STORAGE_DIR, storedName);
    const uploadedAt = new Date().toISOString();

    await writeFile(storedPath, file.buffer);

    const resume = {
      id: randomUUID(),
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      uploadedAt,
      fileName: storedName,
      filePath: storedPath,
      downloadUrl: `/api/resume/${storedName}/download`,
    };

    const resumes = await loadIndex();
    resumes.push(resume);
    await saveIndex(resumes);

    return res.status(201).json({
      message: "Resume uploaded successfully.",
      resume,
    });
  } catch (error) {
    return next(error);
  }
};

export const downloadResume = async (req, res, next) => {
  try {
    const resumes = await loadIndex();
    const resume = resumes.find((item) => item.id === req.params.id || item.fileName === req.params.id);

    if (!resume) {
      throw buildError("Resume file not found.", 404);
    }

    res.setHeader("Content-Type", resume.mimeType);
    res.setHeader("Content-Disposition", `attachment; filename="${resume.originalName}"`);

    const downloadStream = createReadStream(resume.filePath);
    downloadStream.on("error", next);
    downloadStream.pipe(res);
  } catch (error) {
    return next(error);
  }
};

export const viewResume = async (req, res, next) => {
  try {
    const resumes = await loadIndex();
    const resume = resumes.find((item) => item.id === req.params.id || item.fileName === req.params.id);

    if (!resume) {
      throw buildError("Resume file not found.", 404);
    }

    res.setHeader("Content-Type", resume.mimeType);
    res.setHeader("Content-Disposition", `inline; filename="${resume.originalName}"`);

    const viewStream = createReadStream(resume.filePath);
    viewStream.on("error", next);
    viewStream.pipe(res);
  } catch (error) {
    return next(error);
  }
};

export const downloadLatestResume = async (_req, res, next) => {
  try {
    const resumes = await loadIndex();
    const latestResume = resolveLatest(resumes);

    if (!latestResume) {
      throw buildError("No resume has been uploaded yet.", 404);
    }

    res.setHeader("Content-Type", latestResume.mimeType);
    res.setHeader("Content-Disposition", `attachment; filename="${latestResume.originalName}"`);

    const downloadStream = createReadStream(latestResume.filePath);
    downloadStream.on("error", next);
    downloadStream.pipe(res);
  } catch (error) {
    return next(error);
  }
};

export const viewLatestResume = async (_req, res, next) => {
  try {
    const resumes = await loadIndex();
    const latestResume = resolveLatest(resumes);

    if (!latestResume) {
      throw buildError("No resume has been uploaded yet.", 404);
    }

    res.setHeader("Content-Type", latestResume.mimeType);
    res.setHeader("Content-Disposition", `inline; filename="${latestResume.originalName}"`);

    const viewStream = createReadStream(latestResume.filePath);
    viewStream.on("error", next);
    viewStream.pipe(res);
  } catch (error) {
    return next(error);
  }
};

export const deleteResume = async (req, res, next) => {
  try {
    const resumes = await loadIndex();
    const resumeIndex = resumes.findIndex((item) => item.id === req.params.id || item.fileName === req.params.id);

    if (resumeIndex === -1) {
      throw buildError("Resume file not found.", 404);
    }

    const [resume] = resumes.splice(resumeIndex, 1);
    await unlink(resume.filePath).catch(() => {});
    await saveIndex(resumes);

    return res.status(200).json({ message: "Resume deleted successfully." });
  } catch (error) {
    return next(error);
  }
};