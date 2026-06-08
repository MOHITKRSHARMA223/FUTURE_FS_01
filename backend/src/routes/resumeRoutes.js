import { Router } from "express";
import {
  deleteResume,
  downloadLatestResume,
  downloadResume,
  getLatestResume,
  listResumes,
  resumeUploadMiddleware,
  viewLatestResume,
  viewResume,
  uploadResume,
} from "../controllers/resumeController.js";
import { requireAdminAuth } from "../middleware/adminAuth.js";

const router = Router();

router.get("/latest", getLatestResume);
router.get("/latest/download", downloadLatestResume);
router.get("/latest/view", viewLatestResume);
router.get("/", listResumes);
router.get("/:id/download", downloadResume);
router.get("/:id/view", viewResume);
router.post("/upload", requireAdminAuth, resumeUploadMiddleware, uploadResume);
router.delete("/:id", requireAdminAuth, deleteResume);

export default router;