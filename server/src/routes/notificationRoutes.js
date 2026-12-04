import { Router } from 'express';
import {
  getUnreadCount,
  getNotifications,
  markNotificationRead,
  markAllRead,
} from '../controllers/notificationController.js';
import { authenticate } from '../middlewares/auth.js';

const router = Router();
router.use(authenticate);

router.get('/unread-count', getUnreadCount);
router.get('/', getNotifications);
router.put('/read-all', markAllRead);
router.put('/:id/read', markNotificationRead);

export default router;
