import { Router } from 'express';
import multer from 'multer';
import {
  getMyMembership,
  createOrder,
  verifyPayment,
  renewMembership,
  submitManualUpiPayment,
  activateTestSubscription,
} from '../controllers/membershipController.js';
import { authenticate } from '../middlewares/auth.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.use(authenticate);

router.get('/', getMyMembership);
router.post('/create-order', createOrder);
router.post('/verify-payment', verifyPayment);
router.post('/renew', renewMembership);
router.post('/manual-upi', upload.single('receipt'), submitManualUpiPayment);
router.post('/test-activate', activateTestSubscription);

export default router;
