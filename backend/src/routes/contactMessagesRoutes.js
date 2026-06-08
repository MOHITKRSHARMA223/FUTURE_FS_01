import { Router } from "express";
import {
	listContactMessages,
	listUnreadContactMessages,
	countUnreadContactMessages,
	exportContactMessages,
	updateContactMessage,
	deleteContactMessage,
} from "../controllers/contactMessagesController.js";
import { requireAdminAuth } from "../middleware/adminAuth.js";

const router = Router();

router.get("/", requireAdminAuth, listContactMessages);
router.get("/unread", requireAdminAuth, listUnreadContactMessages);
router.get("/count", requireAdminAuth, countUnreadContactMessages);
router.get("/export", requireAdminAuth, exportContactMessages);
router.put("/:id", requireAdminAuth, updateContactMessage);
router.delete("/:id", requireAdminAuth, deleteContactMessage);

export default router;
