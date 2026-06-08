import mongoose from "mongoose";
import ContactMessage from "../models/ContactMessage.js";
import { validateContactPayload } from "../validators/contactValidator.js";
import { randomUUID } from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { sendNotificationEmail } from "../utils/emailNotify.js";

const STORAGE_DIR = path.join(process.cwd(), "storage", "contact-messages");
const INDEX_FILE = path.join(STORAGE_DIR, "index.json");

const ensureStorage = async () => {
  await mkdir(STORAGE_DIR, { recursive: true });
};

const loadMessages = async () => {
  try {
    const content = await readFile(INDEX_FILE, "utf8");
    return JSON.parse(content);
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }

    throw error;
  }
};

const saveMessages = async (messages) => {
  await ensureStorage();
  await writeFile(INDEX_FILE, JSON.stringify(messages, null, 2), "utf8");
};

export const createContactMessage = async (req, res, next) => {
  try {
    const { name, email, message, subject, category, phone, company } = req.body;

    const validationError = validateContactPayload({ name, email, message });
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    if (mongoose.connection.readyState === 1) {
      const savedMessage = await ContactMessage.create({
        name: name.trim(),
        email: email.trim(),
        message: message.trim(),
        subject: subject ? String(subject).trim() : undefined,
        category: category ? String(category).trim() : undefined,
        phone: phone ? String(phone).trim() : undefined,
        company: company ? String(company).trim() : undefined,
        read: false,
        archived: false,
        starred: false,
        important: false,
      });

      // notify admin (best-effort)
      sendNotificationEmail({
        id: savedMessage._id,
        name: savedMessage.name,
        email: savedMessage.email,
        message: savedMessage.message,
        createdAt: savedMessage.createdAt,
      }).catch(() => {});

      return res.status(201).json({
        message: "Message submitted successfully.",
        id: savedMessage._id,
      });
    }

    const messages = await loadMessages();
    const savedMessage = {
      id: randomUUID(),
      name: name.trim(),
      email: email.trim(),
      message: message.trim(),
      subject: subject ? String(subject).trim() : undefined,
      category: category ? String(category).trim() : undefined,
      phone: phone ? String(phone).trim() : undefined,
      company: company ? String(company).trim() : undefined,
      read: false,
      archived: false,
      starred: false,
      important: false,
      createdAt: new Date().toISOString(),
    };

    messages.push(savedMessage);
    await saveMessages(messages);

    // notify admin (best-effort)
    sendNotificationEmail(savedMessage).catch(() => {});

    return res.status(201).json({
      message: "Message submitted successfully.",
      id: savedMessage.id,
    });
  } catch (error) {
    return next(error);
  }
};
