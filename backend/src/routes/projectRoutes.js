import express from "express";
import {
  listProjects,
  createProject,
  updateProject,
  deleteProject,
  reorderProjects,
  projectUploadMiddleware,
  viewProjectImage,
  viewProjectGalleryImage,
} from "../controllers/projectController.js";
import { requireAdminAuth } from "../middleware/adminAuth.js";

const router = express.Router();

// public
router.get("/", listProjects);
router.get("/:id/image", viewProjectImage);
router.get("/:id/image/:idx", viewProjectGalleryImage);

// admin-protected
router.post("/", requireAdminAuth, projectUploadMiddleware, createProject);
router.put("/:id", requireAdminAuth, projectUploadMiddleware, updateProject);
router.delete("/:id", requireAdminAuth, deleteProject);
router.patch("/reorder", requireAdminAuth, reorderProjects);

export default router;
