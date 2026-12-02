import prisma from '../config/prisma.js';
import { calculateAge } from '../utils/age.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../utils/errors.js';
import { createNotification, notifyAllAdmins } from '../services/notificationService.js';

export async function sendInterest(req, res, next) {
  try {
    const { receiverProfileId, message = '' } = req.body;
    const senderProfile = await prisma.memberProfile.findUnique({
      where: { userId: req.user.id },
    });

    if (!senderProfile) {
      throw new ValidationError('Please complete your profile before sending interests.');
    }

    if (senderProfile.id === receiverProfileId) {
      throw new ValidationError('You cannot send an interest to your own profile.');
    }

    const receiverProfile = await prisma.memberProfile.findUnique({
      where: { id: receiverProfileId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            isActive: true,
            isSuspended: true,
            memberships: { where: { status: 'ACTIVE', expiryDate: { gt: new Date() } } },
          },
        },
      },
    });

    if (!receiverProfile || receiverProfile.deletedAt) {
      throw new NotFoundError('Target profile not found.');
    }

    if (
      receiverProfile.profileStatus !== 'APPROVED' ||
      !receiverProfile.user.isActive ||
      receiverProfile.user.isSuspended ||
      receiverProfile.user.memberships.length === 0
    ) {
      throw new ForbiddenError('Cannot send interest to an inactive or expired profile.');
    }

    const blocked = await prisma.blockedUser.findFirst({
      where: {
        OR: [
          { blockerUserId: req.user.id, blockedUserId: receiverProfile.userId },
          { blockerUserId: receiverProfile.userId, blockedUserId: req.user.id },
        ],
      },
    });

    if (blocked) {
      throw new ForbiddenError('Cannot send interest to a blocked profile.');
    }

    const existing = await prisma.interest.findUnique({
      where: {
        senderProfileId_receiverProfileId: {
          senderProfileId: senderProfile.id,
          receiverProfileId,
        },
      },
    });

    if (existing) {
      throw new ConflictError('You have already sent an interest to this profile.');
    }

    const interest = await prisma.interest.create({
      data: {
        senderProfileId: senderProfile.id,
        receiverProfileId,
        message: message.trim() || null,
        status: 'PENDING',
      },
    });

    await createNotification({
      userId: receiverProfile.user.id,
      type: 'INTEREST_RECEIVED',
      title: 'New Interest Received',
      message: `${senderProfile.displayName} (${senderProfile.matrimonyId}) has expressed interest in your profile.`,
      link: '/interests/received',
      sendMail: true,
      userEmail: receiverProfile.user.email,
    });

    return res.status(201).json({
      success: true,
      message: 'Interest sent successfully.',
      data: interest,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getReceivedInterests(req, res, next) {
  try {
    const profile = await prisma.memberProfile.findUnique({ where: { userId: req.user.id } });
    if (!profile) return res.json({ success: true, data: [] });

    const interests = await prisma.interest.findMany({
      where: { receiverProfileId: profile.id },
      orderBy: { createdAt: 'desc' },
      include: {
        senderProfile: {
          include: {
            spiritualDetails: { select: { denominationName: true } },
            careerDetails: { select: { profession: true } },
            photos: { where: { isPrimary: true }, take: 1 },
          },
        },
      },
    });

    return res.json({
      success: true,
      data: interests.map((i) => ({
        ...i,
        senderProfile: {
          id: i.senderProfile.id,
          matrimonyId: i.senderProfile.matrimonyId,
          displayName: i.senderProfile.displayName,
          age: calculateAge(i.senderProfile.dateOfBirth),
          district: i.senderProfile.district,
          denomination: i.senderProfile.spiritualDetails?.denominationName || '-',
          profession: i.senderProfile.careerDetails?.profession || '-',
          photoUrl: i.senderProfile.photos[0]?.url || null,
        },
      })),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getSentInterests(req, res, next) {
  try {
    const profile = await prisma.memberProfile.findUnique({ where: { userId: req.user.id } });
    if (!profile) return res.json({ success: true, data: [] });

    const interests = await prisma.interest.findMany({
      where: { senderProfileId: profile.id },
      orderBy: { createdAt: 'desc' },
      include: {
        receiverProfile: {
          include: {
            spiritualDetails: { select: { denominationName: true } },
            careerDetails: { select: { profession: true } },
            photos: { where: { isPrimary: true }, take: 1 },
          },
        },
      },
    });

    return res.json({
      success: true,
      data: interests.map((i) => ({
        ...i,
        receiverProfile: {
          id: i.receiverProfile.id,
          matrimonyId: i.receiverProfile.matrimonyId,
          displayName: i.receiverProfile.displayName,
          age: calculateAge(i.receiverProfile.dateOfBirth),
          district: i.receiverProfile.district,
          denomination: i.receiverProfile.spiritualDetails?.denominationName || '-',
          profession: i.receiverProfile.careerDetails?.profession || '-',
          photoUrl: i.receiverProfile.photos[0]?.url || null,
        },
      })),
    });
  } catch (err) {
    return next(err);
  }
}

export async function respondToInterest(req, res, next) {
  try {
    const { action } = req.body; // ACCEPTED, REJECTED, IGNORED
    if (!['ACCEPTED', 'REJECTED', 'IGNORED'].includes(action)) {
      throw new ValidationError('Action must be ACCEPTED, REJECTED, or IGNORED.');
    }

    const myProfile = await prisma.memberProfile.findUnique({ where: { userId: req.user.id } });
    if (!myProfile) {
      throw new NotFoundError('Profile not found.');
    }

    const interest = await prisma.interest.findUnique({
      where: { id: req.params.id },
      include: {
        senderProfile: { include: { user: true } },
      },
    });

    if (!interest || interest.receiverProfileId !== myProfile.id) {
      throw new NotFoundError('Interest request not found.');
    }

    const updated = await prisma.interest.update({
      where: { id: interest.id },
      data: { status: action, respondedAt: new Date() },
    });

    let match = null;
    if (action === 'ACCEPTED') {
      const [memberAId, memberBId] = [interest.senderProfileId, interest.receiverProfileId].sort();
      match = await prisma.match.upsert({
        where: { memberAId_memberBId: { memberAId, memberBId } },
        update: { isActive: true },
        create: {
          memberAId,
          memberBId,
          conversation: { create: {} },
        },
        include: { conversation: true },
      });

      await createNotification({
        userId: interest.senderProfile.userId,
        type: 'INTEREST_ACCEPTED',
        title: 'Interest Accepted — New Match!',
        message: `${myProfile.displayName} (${myProfile.matrimonyId}) accepted your interest. You can now message securely on the platform.`,
        link: '/messages',
        sendMail: true,
        userEmail: interest.senderProfile.user.email,
      });
    }

    return res.json({
      success: true,
      message: `Interest ${action.toLowerCase()}.`,
      data: { interest: updated, match },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMatches(req, res, next) {
  try {
    const myProfile = await prisma.memberProfile.findUnique({ where: { userId: req.user.id } });
    if (!myProfile) return res.json({ success: true, data: [] });

    const matches = await prisma.match.findMany({
      where: {
        isActive: true,
        OR: [{ memberAId: myProfile.id }, { memberBId: myProfile.id }],
      },
      orderBy: { matchedAt: 'desc' },
      include: {
        memberA: {
          include: {
            spiritualDetails: { select: { denominationName: true } },
            photos: { where: { isPrimary: true }, take: 1 },
          },
        },
        memberB: {
          include: {
            spiritualDetails: { select: { denominationName: true } },
            photos: { where: { isPrimary: true }, take: 1 },
          },
        },
        conversation: true,
      },
    });

    const formatted = matches.map((m) => {
      const partner = m.memberAId === myProfile.id ? m.memberB : m.memberA;
      return {
        matchId: m.id,
        matchedAt: m.matchedAt,
        conversationId: m.conversation?.id || null,
        partner: {
          id: partner.id,
          matrimonyId: partner.matrimonyId,
          displayName: partner.displayName,
          age: calculateAge(partner.dateOfBirth),
          district: partner.district,
          denomination: partner.spiritualDetails?.denominationName || '-',
          photoUrl: partner.photos[0]?.url || null,
        },
      };
    });

    return res.json({ success: true, data: formatted });
  } catch (err) {
    return next(err);
  }
}

export async function toggleShortlist(req, res, next) {
  try {
    const { targetProfileId } = req.body;
    const myProfile = await prisma.memberProfile.findUnique({ where: { userId: req.user.id } });
    if (!myProfile) {
      throw new ValidationError('Complete your profile first.');
    }

    const existing = await prisma.shortlist.findUnique({
      where: {
        actorProfileId_targetProfileId: {
          actorProfileId: myProfile.id,
          targetProfileId,
        },
      },
    });

    if (existing) {
      await prisma.shortlist.delete({ where: { id: existing.id } });
      return res.json({ success: true, shortlisted: false, message: 'Removed from shortlist.' });
    }

    await prisma.shortlist.create({
      data: { actorProfileId: myProfile.id, targetProfileId },
    });
    return res.status(201).json({ success: true, shortlisted: true, message: 'Profile shortlisted.' });
  } catch (err) {
    return next(err);
  }
}

export async function getShortlists(req, res, next) {
  try {
    const myProfile = await prisma.memberProfile.findUnique({ where: { userId: req.user.id } });
    if (!myProfile) return res.json({ success: true, data: [] });

    const list = await prisma.shortlist.findMany({
      where: { actorProfileId: myProfile.id },
      orderBy: { createdAt: 'desc' },
      include: {
        targetProfile: {
          include: {
            spiritualDetails: { select: { denominationName: true } },
            careerDetails: { select: { profession: true } },
            photos: { where: { isPrimary: true }, take: 1 },
          },
        },
      },
    });

    return res.json({
      success: true,
      data: list.map((s) => ({
        id: s.id,
        createdAt: s.createdAt,
        profile: {
          id: s.targetProfile.id,
          matrimonyId: s.targetProfile.matrimonyId,
          displayName: s.targetProfile.displayName,
          age: calculateAge(s.targetProfile.dateOfBirth),
          district: s.targetProfile.district,
          denomination: s.targetProfile.spiritualDetails?.denominationName || '-',
          profession: s.targetProfile.careerDetails?.profession || '-',
          photoUrl: s.targetProfile.photos[0]?.url || null,
        },
      })),
    });
  } catch (err) {
    return next(err);
  }
}

export async function reportProfile(req, res, next) {
  try {
    const { reportedProfileId, reason, details } = req.body;
    if (!reason || reason.trim().length < 5) {
      throw new ValidationError('Please provide a reason for reporting this profile.');
    }

    const report = await prisma.profileReport.create({
      data: {
        reporterUserId: req.user.id,
        reportedProfileId,
        reason: reason.trim(),
        details: details?.trim() || null,
      },
    });

    await notifyAllAdmins({
      type: 'ADMIN_PROFILE_REPORTED',
      title: 'Profile Reported for Review',
      message: `A member reported a profile for: ${reason.trim()}`,
      link: '/admin/reports',
    });

    return res.status(201).json({
      success: true,
      message: 'Report submitted to the Church Administrator.',
      data: report,
    });
  } catch (err) {
    return next(err);
  }
}

export async function blockUser(req, res, next) {
  try {
    const { targetProfileId, reason } = req.body;
    const target = await prisma.memberProfile.findUnique({ where: { id: targetProfileId } });
    if (!target) {
      throw new NotFoundError('Profile not found.');
    }

    await prisma.blockedUser.upsert({
      where: {
        blockerUserId_blockedUserId: {
          blockerUserId: req.user.id,
          blockedUserId: target.userId,
        },
      },
      update: { reason: reason || null },
      create: {
        blockerUserId: req.user.id,
        blockedUserId: target.userId,
        reason: reason || null,
      },
    });

    return res.json({ success: true, message: 'User has been blocked.' });
  } catch (err) {
    return next(err);
  }
}
