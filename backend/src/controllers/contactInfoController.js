import { randomUUID } from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";

const STORAGE_DIR = path.join(process.cwd(), "storage", "contact-info");
const CURRENT_FILE = path.join(STORAGE_DIR, "current.json");

const DEFAULT_CONTACT_INFO = {
  id: randomUUID(),
  linkedinUrl: "https://www.linkedin.com/in/mohit-kumar-sharma-155792395",
  githubUrl: "https://github.com/MOHITKRSHARMA223",
  instagramUrl: "",
  email: "sharmamohitkr223@gmail.com",
  phoneNumber: "",
  updatedAt: new Date().toISOString(),
};

const ensureStorage = async () => {
  await mkdir(STORAGE_DIR, { recursive: true });
};

const loadContactInfo = async () => {
  try {
    const content = await readFile(CURRENT_FILE, "utf8");
    return JSON.parse(content);
  } catch (error) {
    if (error.code === "ENOENT") {
      await ensureStorage();
      await writeFile(CURRENT_FILE, JSON.stringify(DEFAULT_CONTACT_INFO, null, 2), "utf8");
      return DEFAULT_CONTACT_INFO;
    }

    throw error;
  }
};

const saveContactInfo = async (contactInfo) => {
  await ensureStorage();
  await writeFile(CURRENT_FILE, JSON.stringify(contactInfo, null, 2), "utf8");
};

const isValidHttpUrl = (value) => {
  try {
    const parsedUrl = new URL(value);
    return parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:";
  } catch (_error) {
    return false;
  }
};

const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

const isValidPhoneNumber = (value) => {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return false;
  }

  const digitCount = trimmedValue.replace(/\D/g, "").length;
  return digitCount >= 7 && digitCount <= 15 && /^[+]?[-()\d\s.]+$/.test(trimmedValue);
};

const buildError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const normalizeInstagramProfileUrl = (value) => {
  if (!value || !value.trim()) return "";

  try {
    const u = new URL(value.trim());
    const host = u.hostname.toLowerCase();
    if (!host.includes("instagram.com")) return null;

    const segments = (u.pathname || "/")
      .split("/")
      .filter(Boolean);

    if (segments.length < 1) return null;

    const username = segments[0];
    if (!/^[A-Za-z0-9._]{1,30}$/.test(username)) return null;

    const reservedRoots = new Set([
      "p",
      "reel",
      "reels",
      "explore",
      "stories",
      "accounts",
      "directory",
      "tv",
      "about",
      "developer",
      "legal",
      "privacy",
    ]);

    if (reservedRoots.has(username.toLowerCase())) return null;

    // Always store a normalized profile URL.
    return `https://www.instagram.com/${username}/`;
  } catch (_e) {
    return null;
  }
};

export const getContactInfo = async (_req, res, next) => {
  try {
    const contactInfo = await loadContactInfo();
    return res.status(200).json({ contactInfo });
  } catch (error) {
    return next(error);
  }
};

export const updateContactInfo = async (req, res, next) => {
  try {
    const { linkedinUrl, githubUrl, instagramUrl, email, phoneNumber } = req.body;

    if (!linkedinUrl || !githubUrl || !email || !phoneNumber) {
      throw buildError("LinkedIn, GitHub, email, and phone number are required.");
    }

    if (!isValidHttpUrl(linkedinUrl)) {
      throw buildError("Please enter a valid LinkedIn URL.");
    }

    if (!isValidHttpUrl(githubUrl)) {
      throw buildError("Please enter a valid GitHub URL.");
    }

    const normalizedInstagramUrl = normalizeInstagramProfileUrl(instagramUrl || "");
    if ((instagramUrl || "").trim() && !normalizedInstagramUrl) {
      throw buildError("Please enter a valid Instagram profile URL.");
    }

    if (!isValidEmail(email)) {
      throw buildError("Please enter a valid email address.");
    }

    if (!isValidPhoneNumber(phoneNumber)) {
      throw buildError("Please enter a valid phone number.");
    }

    const contactInfo = {
      id: randomUUID(),
      linkedinUrl: linkedinUrl.trim(),
      githubUrl: githubUrl.trim(),
      instagramUrl: normalizedInstagramUrl || "",
      email: email.trim().toLowerCase(),
      phoneNumber: phoneNumber.trim(),
      updatedAt: new Date().toISOString(),
    };

    await saveContactInfo(contactInfo);

    return res.status(200).json({
      message: "Contact information updated successfully.",
      contactInfo,
    });
  } catch (error) {
    return next(error);
  }
};