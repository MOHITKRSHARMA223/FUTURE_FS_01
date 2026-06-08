import express from "express";
import { requireAdminAuth } from "../middleware/adminAuth.js";
import {
  getInbox,
  countUnread,
  updateInboxItem,
  deleteInboxItem,
  exportInbox,
} from "../controllers/inboxController.js";
import { inboundEmailWebhook } from "../controllers/inboxController.js";

const router = express.Router();

router.get("/", requireAdminAuth, getInbox);
router.get("/count", requireAdminAuth, countUnread);
router.get("/unread", requireAdminAuth, getInbox); // client can filter unread from items
router.get("/export", requireAdminAuth, exportInbox);
// webhook for inbound email providers (signed by INBOX_WEBHOOK_SECRET or admin-only)
router.post("/webhook", inboundEmailWebhook);
router.put("/:id", requireAdminAuth, updateInboxItem);
router.delete("/:id", requireAdminAuth, deleteInboxItem);

export default router;
