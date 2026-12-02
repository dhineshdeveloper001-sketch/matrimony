import { Router } from 'express';
import {
  getDashboardAnalytics,
  listMembers,
  getPendingProfiles,
  getMemberVerificationDetail,
  downloadPrivateDocument,
  approveProfile,
  rejectProfile,
  requestCorrection,
  toggleSuspendMember,
  listPayments,
  verifyManualPayment,
  exportPaymentsCsv,
  getAuditLogs,
  listDenominations,
  createDenomination,
  listChurches,
  createChurch,
  listReports,
  resolveReport,
  getSystemSettings,
  updateSystemSetting,
} from '../controllers/adminController.js';
import { authenticate, requireAdmin } from '../middlewares/auth.js';

const router = Router();

router.use(authenticate, requireAdmin);

router.get('/dashboard', getDashboardAnalytics);
router.get('/analytics', getDashboardAnalytics);
router.get('/members', listMembers);
router.get('/pending-profiles', getPendingProfiles);
router.get('/members/:id', getMemberVerificationDetail);
router.get('/documents/:docId/download', downloadPrivateDocument);

router.put('/profiles/:id/approve', approveProfile);
router.put('/profiles/:id/reject', rejectProfile);
router.put('/profiles/:id/request-correction', requestCorrection);
router.put('/profiles/:id/suspend', toggleSuspendMember);

router.get('/payments', listPayments);
router.get('/payments/export', exportPaymentsCsv);
router.put('/payments/:id/verify-manual', verifyManualPayment);

router.get('/audit-logs', getAuditLogs);

router.get('/denominations', listDenominations);
router.post('/denominations', createDenomination);
router.get('/churches', listChurches);
router.post('/churches', createChurch);

router.get('/reports', listReports);
router.put('/reports/:id/resolve', resolveReport);

router.get('/settings', getSystemSettings);
router.put('/settings', updateSystemSetting);

export default router;
