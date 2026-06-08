import express from 'express';
import {
  listEducation,
  getEducation,
  createEducation,
  updateEducation,
  deleteEducation,
  reorderEducation,
  getEducationLogo,
  educationUploadMiddleware,
} from '../controllers/educationController.js';
import { requireAdminAuth } from '../middleware/adminAuth.js';

const router = express.Router();

// Public routes
router.get('/', listEducation);
router.get('/:id', getEducation);
router.get('/:id/logo', getEducationLogo);

// Admin routes (require JWT authentication)
router.post('/', requireAdminAuth, educationUploadMiddleware, createEducation);
router.put('/:id', requireAdminAuth, educationUploadMiddleware, updateEducation);
router.delete('/:id', requireAdminAuth, deleteEducation);
router.patch('/reorder', requireAdminAuth, reorderEducation);

export default router;
