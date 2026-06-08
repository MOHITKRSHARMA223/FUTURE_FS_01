import { randomUUID } from "crypto";
import { createReadStream } from "fs";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import path from "path";
import multer from "multer";

const STORAGE_DIR = path.join(process.cwd(), "storage", "communities");
const LOGOS_DIR = path.join(STORAGE_DIR, "logos");
const INDEX_FILE = path.join(STORAGE_DIR, "index.json");

const MAX_FILE_SIZE = 8 * 1024 * 1024;
const ALLOWED_LOGO_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
});

const ensureStorage = async () => {
  await mkdir(LOGOS_DIR, { recursive: true });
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

const loadCommunities = async () => safeReadJson(INDEX_FILE, []);

const saveCommunities = async (communities) => {
  await ensureStorage();
  await writeFile(INDEX_FILE, JSON.stringify(communities, null, 2), "utf8");
};

const buildError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const isValidUrl = (value) => {
  try {
    const parsedUrl = new URL(value);
    return parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:";
  } catch (_error) {
    return false;
  }
};

const normalizeDate = (value) => {
  if (!value || !value.trim()) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
};

const sortByOrder = (communities) =>
  communities
    .slice()
    .sort((left, right) => {
      if (left.order !== right.order) return Number(left.order) - Number(right.order);
      return new Date(right.createdAt) - new Date(left.createdAt);
    });

const toPayload = (community) => ({
  id: community.id,
  communityName: community.communityName,
  organizationName: community.organizationName,
  role: community.role,
  description: community.description,
  websiteUrl: community.websiteUrl,
  joinDate: community.joinDate,
  logoUrl: `/api/communities/${community.id}/logo`,
  order: community.order,
  createdAt: community.createdAt,
  updatedAt: community.updatedAt,
});

const getLogoExtension = (mimeType, originalName) => {
  if (mimeType === "image/jpeg") return originalName.toLowerCase().endsWith(".jpeg") ? ".jpeg" : ".jpg";
  if (mimeType === "image/png") return ".png";
  if (mimeType === "image/webp") return ".webp";
  return path.extname(originalName).toLowerCase();
};

const deleteStoredFile = async (filePath) => {
  await unlink(filePath).catch(() => {});
};

export const communityUploadMiddleware = upload.single("communityLogo");

export const listCommunities = async (_req, res, next) => {
  try {
    const communities = await loadCommunities();
    return res.status(200).json({ communities: sortByOrder(communities).map(toPayload) });
  } catch (error) {
    return next(error);
  }
};

export const createCommunity = async (req, res, next) => {
  try {
    const {
      communityName,
      organizationName,
      role,
      description,
      websiteUrl = "",
      joinDate = "",
    } = req.body;
    const file = req.file;

    if (!communityName?.trim() || !organizationName?.trim() || !role?.trim() || !description?.trim()) {
      throw buildError("Community name, organization/platform name, role, and description are required.");
    }

    if (!file) {
      throw buildError("Please upload a community logo/image.");
    }

    if (!ALLOWED_LOGO_MIME_TYPES.has(file.mimetype)) {
      throw buildError("Only JPG, JPEG, PNG, and WEBP images are allowed.");
    }

    const normalizedWebsite = websiteUrl.trim();
    if (normalizedWebsite && !isValidUrl(normalizedWebsite)) {
      throw buildError("Please enter a valid community website URL.");
    }

    const normalizedJoinDate = normalizeDate(joinDate);
    if (joinDate?.trim() && !normalizedJoinDate) {
      throw buildError("Please enter a valid join date.");
    }

    await ensureStorage();

    const extension = getLogoExtension(file.mimetype, file.originalname);
    const logoFileName = `${Date.now()}-${randomUUID()}${extension}`;
    const logoFilePath = path.join(LOGOS_DIR, logoFileName);
    await writeFile(logoFilePath, file.buffer);

    const communities = await loadCommunities();
    const nextOrder = communities.length ? Math.max(...communities.map((item) => Number(item.order) || 0)) + 1 : 1;

    const now = new Date().toISOString();
    const community = {
      id: randomUUID(),
      communityName: communityName.trim(),
      organizationName: organizationName.trim(),
      role: role.trim(),
      description: description.trim(),
      websiteUrl: normalizedWebsite,
      joinDate: normalizedJoinDate || "",
      logoFileName,
      logoFilePath,
      logoFileType: file.mimetype,
      order: nextOrder,
      createdAt: now,
      updatedAt: now,
    };

    communities.push(community);
    await saveCommunities(communities);

    return res.status(201).json({
      message: "Community added successfully.",
      community: toPayload(community),
    });
  } catch (error) {
    return next(error);
  }
};

export const updateCommunity = async (req, res, next) => {
  try {
    const {
      communityName,
      organizationName,
      role,
      description,
      websiteUrl = "",
      joinDate = "",
    } = req.body;
    const file = req.file;

    if (!communityName?.trim() || !organizationName?.trim() || !role?.trim() || !description?.trim()) {
      throw buildError("Community name, organization/platform name, role, and description are required.");
    }

    const normalizedWebsite = websiteUrl.trim();
    if (normalizedWebsite && !isValidUrl(normalizedWebsite)) {
      throw buildError("Please enter a valid community website URL.");
    }

    const normalizedJoinDate = normalizeDate(joinDate);
    if (joinDate?.trim() && !normalizedJoinDate) {
      throw buildError("Please enter a valid join date.");
    }

    const communities = await loadCommunities();
    const index = communities.findIndex((item) => item.id === req.params.id);
    if (index === -1) {
      throw buildError("Community not found.", 404);
    }

    const currentCommunity = communities[index];
    let nextFile = currentCommunity;

    if (file) {
      if (!ALLOWED_LOGO_MIME_TYPES.has(file.mimetype)) {
        throw buildError("Only JPG, JPEG, PNG, and WEBP images are allowed.");
      }

      const extension = getLogoExtension(file.mimetype, file.originalname);
      const logoFileName = `${Date.now()}-${randomUUID()}${extension}`;
      const logoFilePath = path.join(LOGOS_DIR, logoFileName);

      await ensureStorage();
      await writeFile(logoFilePath, file.buffer);
      await deleteStoredFile(currentCommunity.logoFilePath);

      nextFile = {
        ...currentCommunity,
        logoFileName,
        logoFilePath,
        logoFileType: file.mimetype,
      };
    }

    const updatedCommunity = {
      ...nextFile,
      communityName: communityName.trim(),
      organizationName: organizationName.trim(),
      role: role.trim(),
      description: description.trim(),
      websiteUrl: normalizedWebsite,
      joinDate: normalizedJoinDate || "",
      updatedAt: new Date().toISOString(),
    };

    communities[index] = updatedCommunity;
    await saveCommunities(communities);

    return res.status(200).json({
      message: "Community updated successfully.",
      community: toPayload(updatedCommunity),
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteCommunity = async (req, res, next) => {
  try {
    const communities = await loadCommunities();
    const index = communities.findIndex((item) => item.id === req.params.id);

    if (index === -1) {
      throw buildError("Community not found.", 404);
    }

    const [removedCommunity] = communities.splice(index, 1);
    await deleteStoredFile(removedCommunity.logoFilePath);

    const normalized = communities
      .sort((left, right) => Number(left.order) - Number(right.order))
      .map((item, idx) => ({ ...item, order: idx + 1 }));

    await saveCommunities(normalized);
    return res.status(200).json({ message: "Community deleted successfully." });
  } catch (error) {
    return next(error);
  }
};

export const reorderCommunities = async (req, res, next) => {
  try {
    const { orderedIds } = req.body;
    if (!Array.isArray(orderedIds)) {
      throw buildError("orderedIds must be an array of community ids.");
    }

    const communities = await loadCommunities();
    const byId = new Map(communities.map((item) => [item.id, item]));

    const seen = new Set();
    const ordered = [];

    for (const id of orderedIds) {
      if (!byId.has(id) || seen.has(id)) continue;
      ordered.push(byId.get(id));
      seen.add(id);
    }

    for (const item of communities) {
      if (!seen.has(item.id)) ordered.push(item);
    }

    const now = new Date().toISOString();
    const reordered = ordered.map((item, idx) => ({
      ...item,
      order: idx + 1,
      updatedAt: now,
    }));

    await saveCommunities(reordered);

    return res.status(200).json({
      message: "Communities reordered successfully.",
      communities: sortByOrder(reordered).map(toPayload),
    });
  } catch (error) {
    return next(error);
  }
};

export const viewCommunityLogo = async (req, res, next) => {
  try {
    const communities = await loadCommunities();
    const community = communities.find((item) => item.id === req.params.id);

    if (!community) {
      throw buildError("Community not found.", 404);
    }

    res.setHeader("Content-Type", community.logoFileType || "image/jpeg");
    res.setHeader("Content-Disposition", `inline; filename=\"${community.logoFileName}\"`);

    const stream = createReadStream(community.logoFilePath);
    stream.on("error", next);
    stream.pipe(res);
  } catch (error) {
    return next(error);
  }
};
