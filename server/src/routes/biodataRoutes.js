import { Router } from 'express';
import {
  downloadMyBiodata,
  downloadMemberBiodata,
  getPublicMetadata,
} from '../controllers/biodataController.js';
import { authenticate, requireActiveMembership } from '../middlewares/auth.js';

const router = Router();

router.get('/public/metadata', getPublicMetadata);
router.get('/biodata/me', authenticate, downloadMyBiodata);
router.get('/biodata/:id', authenticate, requireActiveMembership, downloadMemberBiodata);

export default router;
