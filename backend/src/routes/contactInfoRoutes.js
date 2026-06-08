import { Router } from "express";
import { getContactInfo, updateContactInfo } from "../controllers/contactInfoController.js";
import { requireAdminAuth } from "../middleware/adminAuth.js";

const router = Router();

router.get("/", getContactInfo);
router.put("/", requireAdminAuth, updateContactInfo);

export default router;