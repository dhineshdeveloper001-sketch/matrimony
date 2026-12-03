import fs from 'fs/promises';
import path from 'path';
import prisma from '../config/prisma.js';
import { env } from '../config/env.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.js';
import { calculateAge } from '../utils/age.js';
import { logAdminAction } from '../services/auditService.js';
import { syncMembershipAfterPaymentAndApproval } from '../services/paymentService.js';
import { createNotification } from '../services/notificationService.js';
import { DEFAULT_MATCHING_WEIGHTS } from '../constants/matrimony.js';
import { parsePositiveInt } from '../utils/query.js';

const ALLOWED_SETTING_KEYS = new Set(['payment_config', 'matching_weights', 'website_content']);

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function csvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

function validatePaymentConfig(value) {
  if (!isPlainObject(value)) {
    throw new ValidationError('payment_config must be an object.');
  }

  const config = {};
  for (const [field, [min, max]] of Object.entries({
    annualFeeInr: [1, 1000000],
    durationDays: [1, 3650],
  })) {
    if (value[field] !== undefined) {
      const parsed = Number(value[field]);
      if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
        throw new ValidationError(`${field} must be between ${min} and ${max}.`);
      }
      if (field === 'durationDays' && !Number.isInteger(parsed)) {
        throw new ValidationError('durationDays must be a whole number.');
      }
      config[field] = parsed;
    }
  }

  for (const field of ['razorpayEnabled', 'cashfreeEnabled', 'manualUpiEnabled']) {
    if (value[field] !== undefined) {
      if (typeof value[field] !== 'boolean') {
        throw new ValidationError(`${field} must be true or false.`);
      }
      config[field] = value[field];
    }
  }

  if (value.beneficiaryName !== undefined) {
    if (
      typeof value.beneficiaryName !== 'string' ||
      value.beneficiaryName.trim().length < 2 ||
      value.beneficiaryName.length > 120
    ) {
      throw new ValidationError('beneficiaryName must be 2–120 characters.');
    }
    config.beneficiaryName = value.beneficiaryName.trim();
  }

  if (value.upiId !== undefined) {
    if (
      typeof value.upiId !== 'string' ||
      value.upiId.length > 120 ||
      !/^[A-Za-z0-9._-]{2,}@[A-Za-z0-9._-]{2,}$/.test(value.upiId)
    ) {
      throw new ValidationError('upiId must be a valid UPI ID.');
    }
    config.upiId = value.upiId;
  }

  if (Object.keys(config).length === 0) {
    throw new ValidationError('payment_config must contain at least one setting.');
  }
  return config;
}

function validateMatchingWeights(value) {
  if (!isPlainObject(value)) {
    throw new ValidationError('matching_weights must be an object.');
  }

  const weights = {};
  for (const key of Object.keys(DEFAULT_MATCHING_WEIGHTS)) {
    if (value[key] === undefined) {
      throw new ValidationError(`matching_weights.${key} is required.`);
    }
    const parsed = Number(value[key]);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
      throw new ValidationError(`matching_weights.${key} must be between 0 and 100.`);
    }
    weights[key] = parsed;
  }

  if (Object.keys(value).some((key) => !(key in DEFAULT_MATCHING_WEIGHTS))) {
    throw new ValidationError('matching_weights contains an unsupported key.');
  }
  if (Object.values(weights).reduce((sum, weight) => sum + weight, 0) <= 0) {
    throw new ValidationError('At least one matching weight must be greater than zero.');
  }
  return weights;
}

function validateWebsiteContent(value) {
  if (!isPlainObject(value)) {
    throw new ValidationError('website_content must be an object.');
  }
  if (JSON.stringify(value).length > 50000) {
    throw new ValidationError('website_content is too large.');
  }
  return value;
}

function validateSettingValue(key, value) {
  if (key === 'payment_config') return validatePaymentConfig(value);
  if (key === 'matching_weights') return validateMatchingWeights(value);
  if (key === 'website_content') return validateWebsiteContent(value);
  throw new ValidationError('Unsupported setting key.');
}

export async function getDashboardAnalytics(req, res, next) {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    const [
      totalMembers,
      totalBrides,
      totalGrooms,
      pendingApprovals,
      activeProfiles,
      activeMemberships,
      realActiveMemberships,
      expiredMemberships,
      successfulPaymentsCount,
      realVerifiedPaymentsCount,
      pendingPaymentsCount,
      testModePaymentsCount,
      testModeMembershipsCount,
      totalInterestRequests,
      pendingInterests,
      acceptedInterests,
      rejectedInterests,
      cancelledInterests,
      interestRequestsLast7Days,
      interestSenderGroups,
      monthlyPaymentsAgg,
      annualPaymentsAgg,
      denominationStats,
      openReportsCount,
    ] = await Promise.all([
      prisma.memberProfile.count({ where: { deletedAt: null } }),
      prisma.memberProfile.count({ where: { gender: 'FEMALE', deletedAt: null } }),
      prisma.memberProfile.count({ where: { gender: 'MALE', deletedAt: null } }),
      prisma.memberProfile.count({ where: { profileStatus: 'PENDING_APPROVAL', deletedAt: null } }),
      prisma.memberProfile.count({
        where: {
          profileStatus: 'APPROVED',
          visibilityMode: 'MEMBERS_ONLY',
          deletedAt: null,
          user: {
            isActive: true,
            isSuspended: false,
            deletedAt: null,
            memberships: { some: { status: 'ACTIVE', expiryDate: { gt: now } } },
          },
        },
      }),
      prisma.membership.count({ where: { status: 'ACTIVE', expiryDate: { gt: now } } }),
      prisma.membership.count({
        where: { isTestMode: false, status: 'ACTIVE', expiryDate: { gt: now } },
      }),
      prisma.membership.count({ where: { status: 'EXPIRED' } }),
      prisma.paymentTransaction.count({ where: { status: 'SUCCESS' } }),
      prisma.paymentTransaction.count({
        where: {
          status: 'SUCCESS',
          paymentMethod: { not: 'TEST_MODE' },
          memberships: { none: { isTestMode: true } },
        },
      }),
      prisma.paymentTransaction.count({
        where: { status: { in: ['CREATED', 'PENDING', 'MANUAL_VERIFICATION_PENDING'] } },
      }),
      prisma.paymentTransaction.count({
        where: {
          OR: [
            { status: 'TEST_MODE' },
            { paymentMethod: 'TEST_MODE' },
            { memberships: { some: { isTestMode: true } } },
          ],
        },
      }),
      prisma.membership.count({ where: { isTestMode: true, status: 'ACTIVE', expiryDate: { gt: now } } }),
      prisma.interest.count(),
      prisma.interest.count({ where: { status: 'PENDING' } }),
      prisma.interest.count({ where: { status: 'ACCEPTED' } }),
      prisma.interest.count({ where: { status: 'REJECTED' } }),
      prisma.interest.count({ where: { status: 'CANCELLED' } }),
      prisma.interest.count({
        where: { createdAt: { gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) } },
      }),
      prisma.interest.groupBy({
        by: ['senderProfileId'],
        _count: { _all: true },
        orderBy: { _count: { senderProfileId: 'desc' } },
        take: 5,
      }),
      prisma.paymentTransaction.aggregate({
        where: {
          status: 'SUCCESS',
          paymentMethod: { not: 'TEST_MODE' },
          memberships: { none: { isTestMode: true } },
          paidAt: { gte: startOfMonth },
        },
        _sum: { amountInr: true },
      }),
      prisma.paymentTransaction.aggregate({
        where: {
          status: 'SUCCESS',
          paymentMethod: { not: 'TEST_MODE' },
          memberships: { none: { isTestMode: true } },
          paidAt: { gte: startOfYear },
        },
        _sum: { amountInr: true },
      }),
      prisma.spiritualDetails.groupBy({
        by: ['denominationName'],
        _count: { _all: true },
      }),
      prisma.profileReport.count({ where: { status: 'OPEN' } }),
    ]);

    const senderProfiles = interestSenderGroups.length
      ? await prisma.memberProfile.findMany({
          where: { id: { in: interestSenderGroups.map((row) => row.senderProfileId) } },
          select: { id: true, displayName: true, matrimonyId: true },
        })
      : [];
    const senderProfileMap = new Map(senderProfiles.map((profile) => [profile.id, profile]));

    return res.json({
      success: true,
      data: {
        summary: {
          totalMembers,
          totalBrides,
          totalGrooms,
          pendingApprovals,
          activeProfiles,
          activeMemberships,
          realActiveMemberships,
          expiredMemberships,
          successfulPaymentsCount,
          realVerifiedPaymentsCount,
          pendingPaymentsCount,
          testModePaymentsCount,
          testModeMembershipsCount,
          totalInterestRequests,
          pendingInterests,
          acceptedInterests,
          rejectedInterests,
          cancelledInterests,
          interestRequestsLast7Days,
          monthlyRevenueInr: monthlyPaymentsAgg._sum.amountInr || 0,
          annualRevenueInr: annualPaymentsAgg._sum.amountInr || 0,
          openReportsCount,
        },
        denominationDistribution: denominationStats.map((d) => ({
          denomination: d.denominationName,
          count: d._count._all,
        })),
        interestActivity: {
          topSenders: interestSenderGroups.map((row) => {
            const sender = senderProfileMap.get(row.senderProfileId);
            return {
              profileId: row.senderProfileId,
              displayName: sender?.displayName || 'Member',
              matrimonyId: sender?.matrimonyId || null,
              sentCount: row._count._all,
            };
          }),
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listMembers(req, res, next) {
  try {
    const page = parsePositiveInt(req.query.page, 1);
    const limit = parsePositiveInt(req.query.limit, 20, 50);
    const skip = (page - 1) * limit;
    const { status, gender, denomination, district, search } = req.query;

    const where = {
      deletedAt: null,
      ...(status ? { profileStatus: status } : {}),
      ...(gender ? { gender } : {}),
      ...(district ? { district: { contains: district, mode: 'insensitive' } } : {}),
      ...(denomination
        ? { spiritualDetails: { denominationName: denomination } }
        : {}),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search, mode: 'insensitive' } },
              { matrimonyId: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.memberProfile.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              isSuspended: true,
              memberships: { orderBy: { createdAt: 'desc' }, take: 1 },
              paymentTransactions: { orderBy: { createdAt: 'desc' }, take: 1 },
            },
          },
          spiritualDetails: {
            select: { denominationName: true, churchName: true },
          },
        },
      }),
      prisma.memberProfile.count({ where }),
    ]);

    return res.json({
      success: true,
      data: {
        items: items.map((m) => ({
          id: m.id,
          matrimonyId: m.matrimonyId,
          fullName: m.fullName,
          gender: m.gender,
          age: calculateAge(m.dateOfBirth),
          district: m.district,
          denomination: m.spiritualDetails?.denominationName || '-',
          churchName: m.spiritualDetails?.churchName || '-',
          profileStatus: m.profileStatus,
          isPastorVerified: m.isPastorVerified,
          isSuspended: m.user.isSuspended,
          paymentStatus: m.user.paymentTransactions[0]?.status || 'NONE',
          membershipStatus: m.user.memberships[0]?.status || 'NONE',
          membershipExpiry: m.user.memberships[0]?.expiryDate || null,
          createdAt: m.createdAt,
        })),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getPendingProfiles(req, res, next) {
  req.query.status = 'PENDING_APPROVAL';
  return listMembers(req, res, next);
}

export async function getMemberVerificationDetail(req, res, next) {
  try {
    const profile = await prisma.memberProfile.findUnique({
      where: { id: req.params.id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            phone: true,
            role: true,
            registeringAs: true,
            parentName: true,
            parentRelationship: true,
            wardName: true,
            isEmailVerified: true,
            isPhoneVerified: true,
            isSuspended: true,
            memberships: { orderBy: { createdAt: 'desc' } },
            paymentTransactions: { orderBy: { createdAt: 'desc' } },
          },
        },
        educationDetails: true,
        careerDetails: true,
        spiritualDetails: true,
        familyDetails: true,
        partnerPreferences: true,
        photos: true,
        documents: true,
      },
    });

    if (!profile) {
      throw new NotFoundError('Member profile not found.');
    }

    await logAdminAction({
      adminId: req.user.id,
      action: 'MEMBER_CONTACT_VIEWED',
      targetType: 'PROFILE',
      targetId: profile.id,
      details: { fields: ['email', 'phone'], matrimonyId: profile.matrimonyId },
      ipAddress: req.ip,
    });

    return res.json({
      success: true,
      data: {
        ...profile,
        age: calculateAge(profile.dateOfBirth),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function downloadPrivateDocument(req, res, next) {
  try {
    const doc = await prisma.verificationDocument.findUnique({
      where: { id: req.params.docId },
    });
    if (!doc) {
      throw new NotFoundError('Document not found.');
    }

    const baseDir = path.resolve(env.privateUploadDir);
    const safeName = path.basename(doc.storagePath);
    const filePath = path.resolve(baseDir, safeName);
    if (!filePath.startsWith(baseDir + path.sep)) {
      throw new ForbiddenError('Invalid document path.');
    }
    const fileBuffer = await fs.readFile(filePath);

    await logAdminAction({
      adminId: req.user.id,
      action: 'VERIFICATION_DOCUMENT_VIEWED',
      targetType: 'PROFILE',
      targetId: doc.profileId,
      details: { documentId: doc.id, documentType: doc.documentType },
      ipAddress: req.ip,
    });

    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${doc.fileName}"`);
    return res.send(fileBuffer);
  } catch (err) {
    return next(err);
  }
}

export async function approveProfile(req, res, next) {
  try {
    const { verifyId = false, verifyChurch = true, notes = '' } = req.body || {};
    const profile = await prisma.memberProfile.findUnique({
      where: { id: req.params.id },
      include: { user: true },
    });

    if (!profile) {
      throw new NotFoundError('Member profile not found.');
    }

    const updated = await prisma.$transaction(async (txClient) => {
      return txClient.memberProfile.update({
        where: { id: profile.id },
        data: {
          profileStatus: 'APPROVED',
          isPastorVerified: true,
          isIdVerified: Boolean(verifyId),
          isChurchVerified: Boolean(verifyChurch),
          verifiedByAdminId: req.user.id,
          verifiedAt: new Date(),
          rejectionReason: null,
          correctionNotes: null,
        },
      });
    });

    let membership = await syncMembershipAfterPaymentAndApproval({
      userId: profile.userId,
    });

    // Test-mode memberships are activated directly, without a SUCCESS gateway
    // transaction. Preserve that active membership when the Pastor approves.
    if (!membership) {
      membership = await prisma.membership.findFirst({
        where: {
          userId: profile.userId,
          status: 'ACTIVE',
          expiryDate: { gt: new Date() },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    await logAdminAction({
      adminId: req.user.id,
      action: 'PROFILE_APPROVED',
      targetType: 'PROFILE',
      targetId: profile.id,
      details: { matrimonyId: profile.matrimonyId, verifyId, verifyChurch, notes },
      ipAddress: req.ip,
    });

    if (membership?.status === 'ACTIVE') {
      await logAdminAction({
        adminId: req.user.id,
        action: 'MEMBERSHIP_ACTIVATED',
        targetType: 'MEMBERSHIP',
        targetId: membership.id,
        details: { userId: profile.userId, expiryDate: membership.expiryDate },
        ipAddress: req.ip,
      });
    }

    await createNotification({
      userId: profile.userId,
      type: 'PROFILE_APPROVED',
      title: 'Profile Approved by Pastor',
      message:
        membership?.status === 'ACTIVE'
          ? 'Congratulations! Your profile is Pastor Verified and your annual membership is now ACTIVE.'
          : 'Your profile has been approved by the Pastor. Complete your ₹1,000 membership payment to activate your account.',
      link: '/dashboard',
      sendMail: true,
      userEmail: profile.user.email,
    });

    return res.json({
      success: true,
      message: 'Profile approved successfully.',
      data: { profile: updated, membership },
    });
  } catch (err) {
    return next(err);
  }
}

export async function rejectProfile(req, res, next) {
  try {
    const { reason } = req.body;
    if (!reason || reason.trim().length < 5) {
      throw new ValidationError('A clear rejection reason is required.');
    }

    const profile = await prisma.memberProfile.findUnique({
      where: { id: req.params.id },
      include: { user: true },
    });
    if (!profile) {
      throw new NotFoundError('Member profile not found.');
    }

    const updated = await prisma.memberProfile.update({
      where: { id: profile.id },
      data: {
        profileStatus: 'REJECTED',
        rejectionReason: reason.trim(),
        isPastorVerified: false,
      },
    });

    await logAdminAction({
      adminId: req.user.id,
      action: 'PROFILE_REJECTED',
      targetType: 'PROFILE',
      targetId: profile.id,
      details: { reason: reason.trim() },
      ipAddress: req.ip,
    });

    await createNotification({
      userId: profile.userId,
      type: 'PROFILE_REJECTED',
      title: 'Profile Verification Update',
      message: `Your profile could not be approved at this time. Reason: ${reason.trim()}. You may edit and resubmit your profile.`,
      link: '/register/wizard',
      sendMail: true,
      userEmail: profile.user.email,
    });

    return res.json({
      success: true,
      message: 'Profile rejected with reason.',
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function requestCorrection(req, res, next) {
  try {
    const { notes } = req.body;
    if (!notes || notes.trim().length < 5) {
      throw new ValidationError('Correction instructions are required.');
    }

    const profile = await prisma.memberProfile.findUnique({
      where: { id: req.params.id },
      include: { user: true },
    });
    if (!profile) {
      throw new NotFoundError('Member profile not found.');
    }

    const updated = await prisma.memberProfile.update({
      where: { id: profile.id },
      data: {
        profileStatus: 'CORRECTION_REQUESTED',
        correctionNotes: notes.trim(),
      },
    });

    await logAdminAction({
      adminId: req.user.id,
      action: 'CORRECTION_REQUESTED',
      targetType: 'PROFILE',
      targetId: profile.id,
      details: { notes: notes.trim() },
      ipAddress: req.ip,
    });

    await createNotification({
      userId: profile.userId,
      type: 'CORRECTION_REQUESTED',
      title: 'Profile Corrections Requested',
      message: `Pastor requested updates to your profile: ${notes.trim()}`,
      link: '/register/wizard',
      sendMail: true,
      userEmail: profile.user.email,
    });

    return res.json({
      success: true,
      message: 'Correction request sent to member.',
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function toggleSuspendMember(req, res, next) {
  try {
    const { suspend = true, reason = 'Suspended by Administrator' } = req.body;
    const profile = await prisma.memberProfile.findUnique({ where: { id: req.params.id } });
    if (!profile) {
      throw new NotFoundError('Member profile not found.');
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: profile.userId },
        data: { isSuspended: Boolean(suspend), suspensionReason: suspend ? reason : null },
      }),
      prisma.memberProfile.update({
        where: { id: profile.id },
        data: { profileStatus: suspend ? 'SUSPENDED' : 'APPROVED' },
      }),
    ]);

    await logAdminAction({
      adminId: req.user.id,
      action: suspend ? 'ACCOUNT_SUSPENDED' : 'ACCOUNT_UNSUSPENDED',
      targetType: 'USER',
      targetId: profile.userId,
      details: { reason },
      ipAddress: req.ip,
    });

    return res.json({
      success: true,
      message: suspend ? 'Account suspended.' : 'Account reactivated.',
    });
  } catch (err) {
    return next(err);
  }
}

export async function listPayments(req, res, next) {
  try {
    const { status } = req.query;
    const page = parsePositiveInt(req.query.page, 1);
    const limit = parsePositiveInt(req.query.limit, 50, 100);
    const skip = (page - 1) * limit;

    const where = status
      ? status === 'TEST_MODE'
        ? {
            OR: [
              { status: 'TEST_MODE' },
              { paymentMethod: 'TEST_MODE' },
              { memberships: { some: { isTestMode: true } } },
            ],
          }
        : { status }
      : {};

    const payments = await prisma.paymentTransaction.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        user: {
          select: {
            fullName: true,
            profile: { select: { matrimonyId: true } },
          },
        },
        memberships: {
          select: {
            id: true,
            planName: true,
            startDate: true,
            expiryDate: true,
            status: true,
            isTestMode: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    return res.json({ success: true, data: payments });
  } catch (err) {
    return next(err);
  }
}

export async function verifyManualPayment(req, res, next) {
  try {
    const { approve = true, notes = '' } = req.body;
    const tx = await prisma.paymentTransaction.findUnique({
      where: { id: req.params.id },
      include: { user: true },
    });

    if (!tx) {
      throw new NotFoundError('Payment transaction not found.');
    }

    if (tx.status === 'TEST_MODE' || tx.paymentMethod === 'TEST_MODE') {
      throw new ValidationError('Test mode payments cannot be verified as real payments.');
    }

    const updated = await prisma.paymentTransaction.update({
      where: { id: tx.id },
      data: {
        status: approve ? 'SUCCESS' : 'REJECTED',
        verifiedByAdminId: req.user.id,
        paidAt: approve ? new Date() : null,
        failureReason: approve ? null : notes || 'Manual payment verification rejected',
      },
    });

    let membership = null;
    if (approve) {
      membership = await syncMembershipAfterPaymentAndApproval({
        userId: tx.userId,
        paymentId: tx.id,
      });
    }

    await logAdminAction({
      adminId: req.user.id,
      action: approve ? 'PAYMENT_VERIFIED' : 'PAYMENT_REJECTED',
      targetType: 'PAYMENT',
      targetId: tx.id,
      details: { utrReference: tx.utrReference, notes },
      ipAddress: req.ip,
    });

    await createNotification({
      userId: tx.userId,
      type: approve ? 'PAYMENT_SUCCESS' : 'PAYMENT_FAILED',
      title: approve ? 'Manual Payment Verified' : 'Manual Payment Rejected',
      message: approve
        ? 'Your manual UPI payment has been verified by the Administrator.'
        : `Your manual UPI payment could not be verified: ${notes}`,
      link: '/membership',
      sendMail: true,
      userEmail: tx.user.email,
    });

    return res.json({
      success: true,
      message: approve ? 'Payment verified.' : 'Payment rejected.',
      data: { transaction: updated, membership },
    });
  } catch (err) {
    return next(err);
  }
}

export async function exportPaymentsCsv(req, res, next) {
  try {
    const payments = await prisma.paymentTransaction.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { fullName: true, email: true } },
        memberships: { select: { isTestMode: true } },
      },
    });

    await logAdminAction({
      adminId: req.user.id,
      action: 'PAYMENTS_EXPORTED',
      targetType: 'PAYMENT_TRANSACTION',
      targetId: 'all',
      details: { recordCount: payments.length, fields: ['email', 'amount', 'status'] },
      ipAddress: req.ip,
    });

    const header =
      'Transaction ID,Member Name,Email,Amount INR,Method,Gateway Ref,UTR,Status,Test Or Test-Linked,Paid At\n';
    const rows = payments
      .map((p) => {
        const testLinked =
          p.status === 'TEST_MODE' ||
          p.paymentMethod === 'TEST_MODE' ||
          p.memberships?.some((membership) => membership.isTestMode);
        return [
          p.id,
          p.user.fullName,
          p.user.email,
          p.amountInr,
          p.paymentMethod,
          p.gatewayPaymentId || p.gatewayOrderId || '',
          p.utrReference || '',
          p.status,
          testLinked ? 'YES' : 'NO',
          p.paidAt ? p.paidAt.toISOString() : '',
        ]
          .map(csvCell)
          .join(',');
      })
      .join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="matrimony-payments.csv"');
    return res.send(header + rows);
  } catch (err) {
    return next(err);
  }
}

export async function getAuditLogs(req, res, next) {
  try {
    const page = parsePositiveInt(req.query.page, 1);
    const limit = parsePositiveInt(req.query.limit, 50, 100);
    const skip = (page - 1) * limit;

    const logs = await prisma.adminAuditLog.findMany({
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        admin: { select: { fullName: true, email: true } },
      },
    });
    return res.json({ success: true, data: logs });
  } catch (err) {
    return next(err);
  }
}

export async function listDenominations(req, res, next) {
  try {
    const items = await prisma.denomination.findMany({ orderBy: { name: 'asc' } });
    return res.json({ success: true, data: items });
  } catch (err) {
    return next(err);
  }
}

export async function createDenomination(req, res, next) {
  try {
    const { name, description } = req.body;
    const created = await prisma.denomination.create({ data: { name, description } });
    await logAdminAction({
      adminId: req.user.id,
      action: 'DENOMINATION_CREATED',
      targetType: 'DENOMINATION',
      targetId: created.id,
      details: { name },
      ipAddress: req.ip,
    });
    return res.status(201).json({ success: true, data: created });
  } catch (err) {
    return next(err);
  }
}

export async function listChurches(req, res, next) {
  try {
    const items = await prisma.church.findMany({
      orderBy: { name: 'asc' },
      include: { denomination: { select: { name: true } } },
    });
    return res.json({ success: true, data: items });
  } catch (err) {
    return next(err);
  }
}

export async function createChurch(req, res, next) {
  try {
    const created = await prisma.church.create({ data: req.body });
    await logAdminAction({
      adminId: req.user.id,
      action: 'CHURCH_CREATED',
      targetType: 'CHURCH',
      targetId: created.id,
      details: { name: created.name },
      ipAddress: req.ip,
    });
    return res.status(201).json({ success: true, data: created });
  } catch (err) {
    return next(err);
  }
}

export async function listReports(req, res, next) {
  try {
    const reports = await prisma.profileReport.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        reporter: { select: { fullName: true, email: true } },
        reportedProfile: { select: { id: true, matrimonyId: true, fullName: true } },
      },
    });
    return res.json({ success: true, data: reports });
  } catch (err) {
    return next(err);
  }
}

export async function resolveReport(req, res, next) {
  try {
    const { status = 'RESOLVED', adminNotes = '' } = req.body;
    const updated = await prisma.profileReport.update({
      where: { id: req.params.id },
      data: {
        status,
        adminNotes,
        resolvedByAdminId: req.user.id,
        resolvedAt: new Date(),
      },
    });
    return res.json({ success: true, data: updated });
  } catch (err) {
    return next(err);
  }
}

export async function getSystemSettings(req, res, next) {
  try {
    const settings = await prisma.systemSetting.findMany();
    const map = {};
    for (const s of settings) {
      map[s.key] = s.value;
    }
    return res.json({ success: true, data: map });
  } catch (err) {
    return next(err);
  }
}

export async function updateSystemSetting(req, res, next) {
  try {
    const { key, value } = req.body;
    if (typeof key !== 'string' || !ALLOWED_SETTING_KEYS.has(key) || value === undefined) {
      throw new ValidationError('A supported setting key and value are required.');
    }
    const safeValue = validateSettingValue(key, value);
    const updated = await prisma.systemSetting.upsert({
      where: { key },
      update: { value: safeValue },
      create: { key, value: safeValue },
    });
    await logAdminAction({
      adminId: req.user.id,
      action: 'SETTINGS_UPDATED',
      targetType: 'SETTINGS',
      targetId: key,
      details: { value },
      ipAddress: req.ip,
    });
    return res.json({ success: true, data: updated });
  } catch (err) {
    return next(err);
  }
}
