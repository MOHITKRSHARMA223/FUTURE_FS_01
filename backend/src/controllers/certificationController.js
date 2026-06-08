import { randomUUID } from "crypto";
import { createReadStream } from "fs";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import path from "path";
import multer from "multer";

const STORAGE_DIR = path.join(process.cwd(), "storage", "certifications");
const FILES_DIR = path.join(STORAGE_DIR, "files");
const INDEX_FILE = path.join(STORAGE_DIR, "index.json");
const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
});

const ensureStorage = async () => {
  await mkdir(FILES_DIR, { recursive: true });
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

const loadCertifications = async () => safeReadJson(INDEX_FILE, []);

const saveCertifications = async (certifications) => {
  await ensureStorage();
  await writeFile(INDEX_FILE, JSON.stringify(certifications, null, 2), "utf8");
};

const buildError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const normalizeUrl = (value) => value.trim();

const isValidUrl = (value) => {
  try {
    const parsedUrl = new URL(value);
    return parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:";
  } catch (_error) {
    return false;
  }
};

const toPayload = (certification) => ({
  id: certification.id,
  title: certification.title,
  organization: certification.organization,
  certificateUrl: certification.certificateUrl,
  fileName: certification.fileName,
  fileType: certification.fileType,
  fileSize: certification.fileSize,
  uploadedAt: certification.uploadedAt,
  updatedAt: certification.updatedAt,
  viewUrl: `/api/certifications/${certification.id}/view`,
});

const sortNewestFirst = (certifications) =>
  certifications.slice().sort((left, right) => new Date(right.uploadedAt) - new Date(left.uploadedAt));

const getExtension = (mimeType, originalName) => {
  if (mimeType === "application/pdf") {
    return ".pdf";
  }

  if (mimeType === "image/jpeg") {
    return originalName.toLowerCase().endsWith(".jpeg") ? ".jpeg" : ".jpg";
  }

  if (mimeType === "image/png") {
    return ".png";
  }

  return path.extname(originalName).toLowerCase();
};

const deleteStoredFile = async (filePath) => {
  await unlink(filePath).catch(() => {});
};

export const certificationUploadMiddleware = upload.single("certificateFile");

export const listCertifications = async (_req, res, next) => {
  try {
    const certifications = await loadCertifications();
    return res.status(200).json({ certifications: sortNewestFirst(certifications).map(toPayload) });
  } catch (error) {
    return next(error);
  }
};

export const createCertification = async (req, res, next) => {
  try {
    const { title, organization, certificateUrl } = req.body;
    const file = req.file;

    if (!title?.trim() || !organization?.trim()) {
      throw buildError("Certification title and issuing organization are required.");
    }

    if (!file) {
      throw buildError("Please upload a certificate file.");
    }

    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw buildError("Only PDF, JPG, JPEG, and PNG files are allowed.");
    }

    if (certificateUrl?.trim() && !isValidUrl(certificateUrl.trim())) {
      throw buildError("Please enter a valid certificate URL.");
    }

    await ensureStorage();

    const extension = getExtension(file.mimetype, file.originalname);
    const fileName = `${Date.now()}-${randomUUID()}${extension}`;
    const filePath = path.join(FILES_DIR, fileName);
    const uploadedAt = new Date().toISOString();

    await writeFile(filePath, file.buffer);

    const certification = {
      id: randomUUID(),
      title: title.trim(),
      organization: organization.trim(),
      certificateUrl: certificateUrl?.trim() || "",
      fileName,
      filePath,
      fileType: file.mimetype,
      fileSize: file.size,
      uploadedAt,
      updatedAt: uploadedAt,
    };

    const certifications = await loadCertifications();
    certifications.push(certification);
    await saveCertifications(certifications);

    return res.status(201).json({
      message: "Certification added successfully.",
      certification: toPayload(certification),
    });
  } catch (error) {
    return next(error);
  }
};

export const updateCertification = async (req, res, next) => {
  try {
    const { title, organization, certificateUrl } = req.body;
    const file = req.file;
    const certifications = await loadCertifications();
    const index = certifications.findIndex((item) => item.id === req.params.id);

    if (index === -1) {
      throw buildError("Certification not found.", 404);
    }

    if (!title?.trim() || !organization?.trim()) {
      throw buildError("Certification title and issuing organization are required.");
    }

    if (certificateUrl?.trim() && !isValidUrl(certificateUrl.trim())) {
      throw buildError("Please enter a valid certificate URL.");
    }

    const currentCertification = certifications[index];
    let nextFile = currentCertification;

    if (file) {
      if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
        throw buildError("Only PDF, JPG, JPEG, and PNG files are allowed.");
      }

      const extension = getExtension(file.mimetype, file.originalname);
      const fileName = `${Date.now()}-${randomUUID()}${extension}`;
      const filePath = path.join(FILES_DIR, fileName);

      await ensureStorage();
      await writeFile(filePath, file.buffer);
      await deleteStoredFile(currentCertification.filePath);

      nextFile = {
        ...currentCertification,
        fileName,
        filePath,
        fileType: file.mimetype,
        fileSize: file.size,
      };
    }

    const updatedAt = new Date().toISOString();
    const updatedCertification = {
      ...nextFile,
      title: title.trim(),
      organization: organization.trim(),
      certificateUrl: certificateUrl?.trim() || "",
      updatedAt,
    };

    certifications[index] = updatedCertification;
    await saveCertifications(certifications);

    return res.status(200).json({
      message: "Certification updated successfully.",
      certification: toPayload(updatedCertification),
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteCertification = async (req, res, next) => {
  try {
    const certifications = await loadCertifications();
    const index = certifications.findIndex((item) => item.id === req.params.id);

    if (index === -1) {
      throw buildError("Certification not found.", 404);
    }

    const [removedCertification] = certifications.splice(index, 1);
    await deleteStoredFile(removedCertification.filePath);
    await saveCertifications(certifications);

    return res.status(200).json({ message: "Certification deleted successfully." });
  } catch (error) {
    return next(error);
  }
};

export const viewCertification = async (req, res, next) => {
  try {
    const certifications = await loadCertifications();
    const certification = certifications.find((item) => item.id === req.params.id);

    if (!certification) {
      throw buildError("Certification not found.", 404);
    }

    res.setHeader("Content-Type", certification.fileType);
    res.setHeader("Content-Disposition", `inline; filename="${certification.fileName}"`);

    const stream = createReadStream(certification.filePath);
    stream.on("error", next);
    stream.pipe(res);
  } catch (error) {
    return next(error);
  }
};