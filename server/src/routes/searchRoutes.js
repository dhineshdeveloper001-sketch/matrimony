import { Router } from 'express';
import {
  getFeaturedProfiles,
  searchProfiles,
  getRecommendations,
  saveSearchFilter,
  getSavedSearches,
} from '../controllers/searchController.js';
import { authenticate, requireActiveMembership } from '../middlewares/auth.js';

const router = Router();

router.get('/featured', getFeaturedProfiles);
router.get('/', authenticate, requireActiveMembership, searchProfiles);
router.get('/recommendations', authenticate, requireActiveMembership, getRecommendations);
router.get('/saved', authenticate, requireActiveMembership, getSavedSearches);
router.post('/saved', authenticate, requireActiveMembership, saveSearchFilter);

export default router;
