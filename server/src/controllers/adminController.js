import fs from 'fs/promises';
import path from 'path';
import prisma from '../config/prisma.js';
import { env } from '../config/env.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.js';
import { calculateAge } from '../utils/age.js';
import { logAdminAction } from '../services/auditService.js';
import { syncMembershipAfterPaymentAndApproval } from '../services/paymentService.js';
import { createNotification } from '../services/notificationService.js';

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
      activeMemberships,
      expiredMemberships,
      successfulPaymentsCount,
      pendingPaymentsCount,
      monthlyPaymentsAgg,
      annualPaymentsAgg,
      denominationStats,
      openReportsCount,
    ] = await Promise.all([
      prisma.memberProfile.count({ where: { deletedAt: null } }),
      prisma.memberProfile.count({ where: { gender: 'FEMALE', deletedAt: null } }),
      prisma.memberProfile.count({ where: { gender: 'MALE', deletedAt: null } }),
      prisma.memberProfile.count({ where: { profileStatus: 'PENDING_APPROVAL', deletedAt: null } }),
      prisma.membership.count({ where: { status: 'ACTIVE', expiryDate: { gt: now } } }),
      prisma.membership.count({ where: { status: 'EXPIRED' } }),
      prisma.paymentTransaction.count({ where: { status: 'SUCCESS' } }),
      prisma.paymentTransaction.count({
        where: { status: { in: ['CREATED', 'PENDING', 'MANUAL_VERIFICATION_PENDING'] } },
      }),
      prisma.paymentTransaction.aggregate({
        where: { status: 'SUCCESS', paidAt: { gte: startOfMonth } },
        _sum: { amountInr: true },
      }),
      prisma.paymentTransaction.aggregate({
        where: { status: 'SUCCESS', paidAt: { gte: startOfYear } },
        _sum: { amountInr: true },
      }),
      prisma.spiritualDetails.groupBy({
        by: ['denominationName'],
        _count: { _all: true },
      }),
      prisma.profileReport.count({ where: { status: 'OPEN' } }),
    ]);

    return res.json({
      success: true,
      data: {
        summary: {
          totalMembers,
          totalBrides,
          totalGrooms,
          pendingApprovals,
          activeMemberships,
          expiredMemberships,
          successfulPaymentsCount,
          pendingPaymentsCount,
          monthlyRevenueInr: monthlyPaymentsAgg._sum.amountInr || 0,
          annualRevenueInr: annualPaymentsAgg._sum.amountInr || 0,
          openReportsCount,
        },
        denominationDistribution: denominationStats.map((d) => ({
          denomination: d.denominationName,
          count: d._count._all,
        })),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listMembers(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));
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
              phone: true,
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

    const membership = await syncMembershipAfterPaymentAndApproval({
      userId: profile.userId,
    });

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
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));
    const skip = (page - 1) * limit;

    const payments = await prisma.paymentTransaction.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        user: {
          select: {
            fullName: true,
            email: true,
            profile: { select: { matrimonyId: true } },
          },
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
        user: { select: { fullName: true, email: true, phone: true } },
      },
    });

    const header = 'Transaction ID,Member Name,Email,Amount INR,Method,Gateway Ref,UTR,Status,Paid At\n';
    const rows = payments
      .map((p) =>
        [
          p.id,
          `"${p.user.fullName.replace(/"/g, '""')}"`,
          p.user.email,
          p.amountInr,
          p.paymentMethod,
          p.gatewayPaymentId || p.gatewayOrderId || '',
          p.utrReference || '',
          p.status,
          p.paidAt ? p.paidAt.toISOString() : '',
        ].join(',')
      )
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
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));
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
    if (!key || value === undefined) {
      throw new ValidationError('Setting key and value are required.');
    }
    const updated = await prisma.systemSetting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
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
