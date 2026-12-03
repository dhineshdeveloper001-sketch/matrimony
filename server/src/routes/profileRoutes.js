import { Router } from 'express';
import multer from 'multer';
import {
  getMyProfile,
  upsertMyProfile,
  submitProfile,
  getProfileById,
  getProfileContact,
  uploadPhoto,
  deletePhoto,
  uploadVerificationDocument,
  exportMyData,
  deleteMyAccount,
} from '../controllers/profileController.js';
import { authenticate, requireActiveMembership } from '../middlewares/auth.js';
import { validateBody } from '../middlewares/validate.js';
import { submitProfileSchema } from '../validators/profileValidator.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max
  },
});

router.use(authenticate);

router.get('/me', getMyProfile);
router.put('/me', upsertMyProfile);
router.post('/submit', validateBody(submitProfileSchema), submitProfile);
router.post('/upload-photo', upload.single('file'), uploadPhoto);
router.delete('/photo/:id', deletePhoto);
router.post('/upload-document', upload.single('file'), uploadVerificationDocument);
router.get('/me/export', exportMyData);
router.delete('/me', deleteMyAccount);
router.get('/:id/contact', requireActiveMembership, getProfileContact);
router.get('/:id', requireActiveMembership, getProfileById);

export default router;
