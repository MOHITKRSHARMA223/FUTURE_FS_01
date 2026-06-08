import { Router } from "express";
import { getProfilePhoto, profilePhotoUploadMiddleware, uploadProfilePhoto, viewProfilePhoto } from "../controllers/profilePhotoController.js";
import { requireAdminAuth } from "../middleware/adminAuth.js";

const router = Router();

router.get("/", getProfilePhoto);
router.get("/view", viewProfilePhoto);
router.post("/", requireAdminAuth, profilePhotoUploadMiddleware, uploadProfilePhoto);

export default router;
