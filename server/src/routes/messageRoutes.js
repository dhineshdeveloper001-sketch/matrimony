import { Router } from 'express';
import {
  getConversations,
  getMessages,
  sendMessage,
} from '../controllers/messageController.js';
import { authenticate, requireActiveMembership } from '../middlewares/auth.js';

const router = Router();

router.use(authenticate, requireActiveMembership);

router.get('/conversations', getConversations);
router.get('/:conversationId', getMessages);
router.post('/', sendMessage);

export default router;
