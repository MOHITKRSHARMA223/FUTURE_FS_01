import { Router } from "express";
import {
  communityUploadMiddleware,
  createCommunity,
  deleteCommunity,
  listCommunities,
  reorderCommunities,
  updateCommunity,
  viewCommunityLogo,
} from "../controllers/communityController.js";
import { requireAdminAuth } from "../middleware/adminAuth.js";

const router = Router();

router.get("/", listCommunities);
router.get("/:id/logo", viewCommunityLogo);
router.post("/", requireAdminAuth, communityUploadMiddleware, createCommunity);
router.put("/:id", requireAdminAuth, communityUploadMiddleware, updateCommunity);
router.patch("/reorder", requireAdminAuth, reorderCommunities);
router.delete("/:id", requireAdminAuth, deleteCommunity);

export default router;
