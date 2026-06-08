import mongoose from "mongoose";
import ContactMessage from "../models/ContactMessage.js";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";

const CONTACT_STORAGE = path.join(process.cwd(), "storage", "contact-messages");
const CONTACT_INDEX = path.join(CONTACT_STORAGE, "index.json");

const EMAIL_STORAGE = path.join(process.cwd(), "storage", "email-messages");
const EMAIL_INDEX = path.join(EMAIL_STORAGE, "index.json");

const ensureDir = async (dir) => {
  await mkdir(dir, { recursive: true });
};

const loadIndex = async (filePath) => {
  try {
    const content = await readFile(filePath, "utf8");
    return JSON.parse(content);
  } catch (err) {
    if (err.code === "ENOENT") return [];
    throw err;
  }
};

const saveIndex = async (filePath, data) => {
  const dir = path.dirname(filePath);
  await ensureDir(dir);
  await writeFile(filePath, JSON.stringify(data, null, 2), "utf8");
};


const normalizeContact = (m) => ({
  id: `m_${m._id || m.id}`,
  source: "Contact Form Message",
  name: m.name || "",
  email: m.email || "",
  subject: m.subject || "",
  message: m.message || "",
  category: m.category || "Contact Form Messages",
  phone: m.phone || "",
  company: m.company || "",
  starred: !!m.starred,
  important: !!m.important,
  createdAt: m.createdAt || m.created_at || m.created || "",
  read: !!m.read,
  archived: !!m.archived,
});

const normalizeEmail = (e) => ({
  id: `e_${e.id || e._id}`,
  source: "Email",
  name: e.fromName || e.name || "",
  email: e.fromEmail || e.email || "",
  subject: e.subject || "",
  message: e.body || e.message || "",
  category: e.category || "Emails",
  phone: e.phone || "",
  company: e.company || "",
  starred: !!e.starred,
  important: !!e.important,
  createdAt: e.receivedAt || e.createdAt || e.date || "",
  read: !!e.read,
  archived: !!e.archived,
});

export const getInbox = async (req, res, next) => {
  try {
    const { page = 1, limit = 50, type, status, search, sort } = req.query;
    let contacts = [];
    if (mongoose.connection.readyState === 1) {
      const docs = await ContactMessage.find().lean();
      contacts = docs.map((d) => ({ id: `m_${d._id}`, ...d }));
    } else {
      contacts = await loadIndex(CONTACT_INDEX);
      contacts = contacts.map((c) => ({ id: `m_${c.id}`, ...c }));
    }

    const emails = (await loadIndex(EMAIL_INDEX)).map((e) => ({ id: `e_${e.id || e._id}`, ...e }));

    let all = [
      ...contacts.map((c) => normalizeContact(c)),
      ...emails.map((e) => normalizeEmail(e)),
    ];

    // basic filtering
    if (type) {
      const t = type.toLowerCase();
      all = all.filter((it) => {
        const cat = (it.category || it.source || "").toString().toLowerCase();
        if (t === "email") return cat.includes("email");
        if (t === "contact") return cat.includes("contact");
        if (t === "support") return cat.includes("support");
        if (t === "business") return cat.includes("business");
        if (t === "collaboration") return cat.includes("collaboration");
        if (t === "internship") return cat.includes("intern");
        return true;
      });
    }

    if (status) {
      const s = status.toLowerCase();
      all = all.filter((it) => {
        if (s === "unread") return !it.read;
        if (s === "read") return !!it.read;
        if (s === "starred") return !!it.starred;
        if (s === "important") return !!it.important;
        if (s === "archived") return !!it.archived;
        return true;
      });
    }

    if (search) {
      const q = String(search).toLowerCase();
      all = all.filter((it) => `${it.name || ""} ${it.email || ""} ${it.subject || ""} ${it.message || ""} ${it.phone || ""} ${it.company || ""}`.toLowerCase().includes(q));
    }

    // sorting
    if (sort === "oldest") {
      all.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
    } else if (sort === "name-asc") {
      all.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    } else if (sort === "name-desc") {
      all.sort((a, b) => (b.name || "").localeCompare(a.name || ""));
    } else {
      // default newest first but keep unread at top
      all.sort((a, b) => {
        if ((a.read ? 1 : 0) !== (b.read ? 1 : 0)) return a.read ? 1 : -1;
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      });
    }

    const p = Math.max(1, Number(page) || 1);
    const l = Math.max(1, Math.min(500, Number(limit) || 50));
    const total = all.length;
    const pages = Math.ceil(total / l) || 1;
    const start = (p - 1) * l;
    const pageItems = all.slice(start, start + l);

    return res.status(200).json({ items: pageItems, total, page: p, pages });
  } catch (error) {
    return next(error);
  }
};

export const countUnread = async (_req, res, next) => {
  try {
    const inboxRes = await getInbox({_req}, { status: () => ({ json: (o) => o }) }, next).catch(() => null);
    // fallback manual: read inbox
    const contacts = mongoose.connection.readyState === 1 ? await ContactMessage.countDocuments({ read: false }) : (await loadIndex(CONTACT_INDEX)).filter((m) => !m.read).length;
    const emails = (await loadIndex(EMAIL_INDEX)).filter((e) => !e.read).length;
    return res.status(200).json({ count: (Number(contacts) + Number(emails)) });
  } catch (error) {
    return next(error);
  }
};

const findAndUpdateContact = async (realId, patch) => {
  if (mongoose.connection.readyState === 1) {
    const updated = await ContactMessage.findByIdAndUpdate(realId, { $set: patch }, { new: true }).lean();
    return updated ? { id: `m_${updated._id}`, ...updated } : null;
  }

  const messages = await loadIndex(CONTACT_INDEX);
  const idx = messages.findIndex((m) => String(m.id || m._id) === String(realId));
  if (idx === -1) return null;
  messages[idx] = { ...messages[idx], ...patch };
  await saveIndex(CONTACT_INDEX, messages);
  return { id: `m_${messages[idx].id}`, ...messages[idx] };
};

const findAndUpdateEmail = async (realId, patch) => {
  const emails = await loadIndex(EMAIL_INDEX);
  const idx = emails.findIndex((e) => String(e.id || e._id) === String(realId));
  if (idx === -1) return null;
  emails[idx] = { ...emails[idx], ...patch };
  await saveIndex(EMAIL_INDEX, emails);
  return { id: `e_${emails[idx].id || emails[idx]._id}`, ...emails[idx] };
};

export const updateInboxItem = async (req, res, next) => {
  try {
    const { id } = req.params; // prefixed id
    const patch = req.body || {};
    if (!id) return res.status(400).json({ message: "Missing id" });
    const prefix = id.slice(0, 2);
    const realId = id.slice(2);

    if (prefix === "m_") {
      const updated = await findAndUpdateContact(realId, patch);
      if (!updated) return res.status(404).json({ message: "Not found" });
      return res.status(200).json({ message: "Updated", item: normalizeContact(updated) });
    }

    if (prefix === "e_") {
      const updated = await findAndUpdateEmail(realId, patch);
      if (!updated) return res.status(404).json({ message: "Not found" });
      return res.status(200).json({ message: "Updated", item: normalizeEmail(updated) });
    }

    return res.status(400).json({ message: "Invalid id prefix" });
  } catch (error) {
    return next(error);
  }
};

export const deleteInboxItem = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!id) return res.status(400).json({ message: "Missing id" });
    const prefix = id.slice(0, 2);
    const realId = id.slice(2);

    if (prefix === "m_") {
      if (mongoose.connection.readyState === 1) {
        const d = await ContactMessage.findByIdAndDelete(realId);
        if (!d) return res.status(404).json({ message: "Not found" });
        return res.status(200).json({ message: "Deleted" });
      }
      const msgs = await loadIndex(CONTACT_INDEX);
      const after = msgs.filter((m) => String(m.id || m._id) !== String(realId));
      await saveIndex(CONTACT_INDEX, after);
      return res.status(200).json({ message: "Deleted" });
    }

    if (prefix === "e_") {
      const emails = await loadIndex(EMAIL_INDEX);
      const after = emails.filter((e) => String(e.id || e._id) !== String(realId));
      await saveIndex(EMAIL_INDEX, after);
      return res.status(200).json({ message: "Deleted" });
    }

    return res.status(400).json({ message: "Invalid id prefix" });
  } catch (error) {
    return next(error);
  }
};

export const exportInbox = async (_req, res, next) => {
  try {
    // reuse getInbox logic
    let contacts = [];
    if (mongoose.connection.readyState === 1) {
      const docs = await ContactMessage.find().lean();
      contacts = docs.map((d) => ({ id: `m_${d._id}`, ...d }));
    } else {
      contacts = await loadIndex(CONTACT_INDEX);
      contacts = contacts.map((c) => ({ id: `m_${c.id}`, ...c }));
    }
    const emails = (await loadIndex(EMAIL_INDEX)).map((e) => ({ id: `e_${e.id || e._id}`, ...e }));
    const all = [
      ...contacts.map((c) => normalizeContact(c)),
      ...emails.map((e) => normalizeEmail(e)),
    ];

    const rows = ["id,type,name,email,subject,createdAt,read,archived,message"];
    for (const m of all) {
      const id = m.id || "";
      const type = m.source || "";
      const name = String(m.name || "").replace(/"/g, '""');
      const email = String(m.email || "").replace(/"/g, '""');
      const subject = String(m.subject || "").replace(/"/g, '""');
      const createdAt = m.createdAt || "";
      const read = !!m.read;
      const archived = !!m.archived;
      const messageText = String(m.message || "").replace(/"/g, '""').replace(/\n/g, "\\n");
      rows.push(`"${id}","${type}","${name}","${email}","${subject}","${createdAt}","${read}","${archived}","${messageText}"`);
    }

    const csv = rows.join("\n");
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", 'attachment; filename="inbox.csv"');
    return res.status(200).send(csv);
  } catch (error) {
    return next(error);
  }
};

// inbound email webhook endpoint
export const inboundEmailWebhook = async (req, res, next) => {
  try {
    const secret = process.env.INBOX_WEBHOOK_SECRET || "";
    const headerSecret = req.headers["x-inbox-secret"] || req.query.secret || "";
    const signature = req.headers["x-inbox-signature"] || "";

    if (secret) {
      if (signature) {
        if (req.rawBody) {
          try {
            const expected = crypto.createHmac("sha256", secret).update(req.rawBody).digest("hex");
            const provided = signature.replace(/^sha256=/, "");
            if (!provided || !expected || provided !== expected) {
              console.warn("Webhook HMAC signature verification failed");
              return res.status(403).json({ message: "Invalid webhook signature" });
            }
          } catch (e) {
            console.error("Error verifying webhook HMAC signature:", e);
            return res.status(403).json({ message: "Invalid webhook signature" });
          }
        } else {
          console.warn("Webhook signature header was provided, but req.rawBody is missing.");
          return res.status(400).json({ message: "Missing raw request body for signature verification" });
        }
      } else if (headerSecret !== secret) {
        return res.status(403).json({ message: "Invalid webhook secret" });
      }
    }

    // expected payload: { fromName, fromEmail, subject, body, receivedAt, phone?, company?, starred?, important? }
    const { fromName, fromEmail, subject, body, receivedAt, phone, company, starred, important, category } = req.body || {};
    if (!fromEmail || !(fromName || body)) {
      return res.status(400).json({ message: "Invalid payload" });
    }

    const emailItem = {
      id: (Date.now() + Math.random()).toString(36),
      fromName: String(fromName || "").trim(),
      fromEmail: String(fromEmail || "").trim(),
      subject: subject ? String(subject).trim() : "",
      body: body ? String(body).trim() : "",
      receivedAt: receivedAt ? new Date(receivedAt).toISOString() : new Date().toISOString(),
      phone: phone ? String(phone).trim() : "",
      company: company ? String(company).trim() : "",
      starred: !!starred,
      important: !!important,
      category: category ? String(category).trim() : "Emails",
      read: false,
      archived: false,
    };

    // persist to DB if connected, otherwise filesystem
    let savedToDb = false;
    let createdId = null;

    if (mongoose.connection.readyState === 1) {
      try {
        const created = await ContactMessage.create({
          name: emailItem.fromName || "Inbound Sender",
          email: emailItem.fromEmail,
          subject: emailItem.subject,
          message: emailItem.body,
          category: emailItem.category,
          phone: emailItem.phone,
          company: emailItem.company,
          starred: emailItem.starred,
          important: emailItem.important,
          read: false,
          archived: false,
        });
        createdId = created._id;
        savedToDb = true;
      } catch (dbError) {
        console.error("Database save failed for inbound email webhook, falling back to filesystem storage. Error:", dbError.message || dbError);
      }
    }

    if (!savedToDb) {
      // filesystem fallback
      const emails = await loadIndex(EMAIL_INDEX);
      emails.push(emailItem);
      await saveIndex(EMAIL_INDEX, emails);
      createdId = emailItem.id;
    }

    return res.status(201).json({ message: "Email received", id: createdId });
  } catch (error) {
    return next(error);
  }
};
