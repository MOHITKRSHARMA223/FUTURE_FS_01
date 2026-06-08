import mongoose from "mongoose";
import ContactMessage from "../models/ContactMessage.js";
import { randomUUID } from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";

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

export const listContactMessages = async (_req, res, next) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const docs = await ContactMessage.find().sort({ createdAt: -1 }).lean();
      return res.status(200).json({ messages: docs });
    }

    const messages = await loadMessages();
    return res.status(200).json({ messages });
  } catch (error) {
    return next(error);
  }
};

export const listUnreadContactMessages = async (_req, res, next) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const docs = await ContactMessage.find({ read: false }).sort({ createdAt: -1 }).lean();
      return res.status(200).json({ messages: docs });
    }

    const messages = await loadMessages();
    const unread = (messages || []).filter((m) => !m.read).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return res.status(200).json({ messages: unread });
  } catch (error) {
    return next(error);
  }
};

export const countUnreadContactMessages = async (_req, res, next) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const cnt = await ContactMessage.countDocuments({ read: false });
      return res.status(200).json({ count: cnt });
    }

    const messages = await loadMessages();
    const cnt = (messages || []).filter((m) => !m.read).length;
    return res.status(200).json({ count: cnt });
  } catch (error) {
    return next(error);
  }
};

export const updateContactMessage = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { read, archived } = req.body;

    if (!id) return res.status(400).json({ message: "Missing message id." });

    if (mongoose.connection.readyState === 1) {
      const updated = await ContactMessage.findByIdAndUpdate(
        id,
        { $set: { read: Boolean(read), archived: Boolean(archived) } },
        { new: true }
      ).lean();

      if (!updated) return res.status(404).json({ message: "Message not found." });
      return res.status(200).json({ message: "Updated", messageDoc: updated });
    }

    const messages = await loadMessages();
    const idx = messages.findIndex((m) => String(m.id || m._id) === String(id));
    if (idx === -1) return res.status(404).json({ message: "Message not found." });

    messages[idx].read = Boolean(read);
    messages[idx].archived = Boolean(archived);
    await saveMessages(messages);
    return res.status(200).json({ message: "Updated", messageDoc: messages[idx] });
  } catch (error) {
    return next(error);
  }
};

export const exportContactMessages = async (_req, res, next) => {
  try {
    let messages = [];
    if (mongoose.connection.readyState === 1) {
      messages = await ContactMessage.find().sort({ createdAt: -1 }).lean();
    } else {
      messages = await loadMessages();
    }

    const rows = ["id,name,email,createdAt,read,archived,message"];
    for (const m of messages) {
      const id = m._id || m.id || "";
      const name = String(m.name || "").replace(/"/g, '""');
      const email = String(m.email || "").replace(/"/g, '""');
      const createdAt = m.createdAt || m.created_at || "";
      const read = !!m.read;
      const archived = !!m.archived;
      const messageText = String(m.message || "").replace(/"/g, '""').replace(/\n/g, "\\n");
      rows.push(`"${id}","${name}","${email}","${createdAt}","${read}","${archived}","${messageText}"`);
    }

    const csv = rows.join("\n");
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", 'attachment; filename="contact-messages.csv"');
    return res.status(200).send(csv);
  } catch (error) {
    return next(error);
  }
};

export const deleteContactMessage = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ message: "Missing message id." });
    }

    if (mongoose.connection.readyState === 1) {
      const deleted = await ContactMessage.findByIdAndDelete(id);
      if (!deleted) {
        return res.status(404).json({ message: "Message not found." });
      }

      return res.status(200).json({ message: "Message deleted." });
    }

    const messages = await loadMessages();
    const after = messages.filter((m) => String(m.id || m._id) !== String(id));
    if (after.length === messages.length) {
      return res.status(404).json({ message: "Message not found." });
    }

    await saveMessages(after);
    return res.status(200).json({ message: "Message deleted." });
  } catch (error) {
    return next(error);
  }
};
