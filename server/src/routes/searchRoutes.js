import { Router } from 'express';
import {
  getFeaturedProfiles,
  searchProfiles,
  getRecommendations,
  saveSearchFilter,
  getSavedSearches,
} from '../controllers/searchController.js';
import { authenticate } from '../middlewares/auth.js';

const router = Router();

router.get('/featured', getFeaturedProfiles);
router.get('/', authenticate, searchProfiles);
router.get('/recommendations', authenticate, getRecommendations);
router.get('/saved', authenticate, getSavedSearches);
router.post('/saved', authenticate, saveSearchFilter);

export default router;
