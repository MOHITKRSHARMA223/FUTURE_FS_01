import { Router } from "express";
import {
  certificationUploadMiddleware,
  createCertification,
  deleteCertification,
  listCertifications,
  updateCertification,
  viewCertification,
} from "../controllers/certificationController.js";
import { requireAdminAuth } from "../middleware/adminAuth.js";

const router = Router();

router.get("/", listCertifications);
router.get("/:id/view", viewCertification);
router.post("/", requireAdminAuth, certificationUploadMiddleware, createCertification);
router.put("/:id", requireAdminAuth, certificationUploadMiddleware, updateCertification);
router.delete("/:id", requireAdminAuth, deleteCertification);

export default router;