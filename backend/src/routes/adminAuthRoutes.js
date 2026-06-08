import { Router } from "express";
import { getAdminSession, loginAdmin } from "../controllers/adminAuthController.js";
import { requireAdminAuth } from "../middleware/adminAuth.js";

const router = Router();

router.post("/login", loginAdmin);
router.get("/me", requireAdminAuth, getAdminSession);

export default router;
