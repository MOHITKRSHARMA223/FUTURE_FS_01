import { randomUUID } from "crypto";
import { createReadStream } from "fs";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import path from "path";
import multer from "multer";

const STORAGE_DIR = path.join(process.cwd(), "storage", "profile-photo");
const INDEX_FILE = path.join(STORAGE_DIR, "current.json");
const MAX_FILE_SIZE = 8 * 1024 * 1024;

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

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

const loadProfilePhoto = async () => safeReadJson(INDEX_FILE, null);

const saveProfilePhoto = async (photo) => {
  await ensureStorage();
  await writeFile(INDEX_FILE, JSON.stringify(photo, null, 2), "utf8");
};

const deleteStoredFile = async (filePath) => {
  await unlink(filePath).catch(() => {});
};

const buildError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const getExtension = (mimeType, originalName) => {
  if (mimeType === "image/jpeg") {
    return originalName.toLowerCase().endsWith(".jpeg") ? ".jpeg" : ".jpg";
  }

  if (mimeType === "image/png") {
    return ".png";
  }

  if (mimeType === "image/webp") {
    return ".webp";
  }

  return path.extname(originalName).toLowerCase();
};

const toPayload = (photo) => {
  if (!photo) {
    return null;
  }

  return {
    id: photo.id,
    fileName: photo.fileName,
    fileType: photo.fileType,
    fileSize: photo.fileSize,
    uploadedAt: photo.uploadedAt,
    viewUrl: "/api/profile-photo/view",
  };
};

export const profilePhotoUploadMiddleware = upload.single("profilePhoto");

export const getProfilePhoto = async (_req, res, next) => {
  try {
    const photo = await loadProfilePhoto();
    return res.status(200).json({ profilePhoto: toPayload(photo) });
  } catch (error) {
    return next(error);
  }
};

export const uploadProfilePhoto = async (req, res, next) => {
  try {
    const file = req.file;

    if (!file) {
      throw buildError("Please upload a profile photo.");
    }

    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw buildError("Only JPG, JPEG, PNG, and WebP images are allowed.");
    }

    await ensureStorage();
    const previousPhoto = await loadProfilePhoto();
    const extension = getExtension(file.mimetype, file.originalname);
    const fileName = `profile-${Date.now()}-${randomUUID()}${extension}`;
    const filePath = path.join(STORAGE_DIR, fileName);
    const uploadedAt = new Date().toISOString();

    await writeFile(filePath, file.buffer);

    const profilePhoto = {
      id: randomUUID(),
      fileName,
      filePath,
      fileType: file.mimetype,
      fileSize: file.size,
      uploadedAt,
    };

    await saveProfilePhoto(profilePhoto);

    if (previousPhoto?.filePath && previousPhoto.filePath !== filePath) {
      await deleteStoredFile(previousPhoto.filePath);
    }

    return res.status(201).json({
      message: "Profile photo updated successfully.",
      profilePhoto: toPayload(profilePhoto),
    });
  } catch (error) {
    return next(error);
  }
};

export const viewProfilePhoto = async (_req, res, next) => {
  try {
    const photo = await loadProfilePhoto();

    if (!photo) {
      throw buildError("Profile photo not found.", 404);
    }

    res.setHeader("Content-Type", photo.fileType);
    res.setHeader("Content-Disposition", `inline; filename=\"${photo.fileName}\"`);

    const stream = createReadStream(photo.filePath);
    stream.on("error", next);
    stream.pipe(res);
  } catch (error) {
    return next(error);
  }
};