import prisma from '../config/prisma.js';
import { calculateAge } from '../utils/age.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../utils/errors.js';
import { createNotification, notifyAllAdmins } from '../services/notificationService.js';
import {
  buildInterestState,
  findInterestBetween,
  formatInterestProfile,
  getRetryAvailableAt,
} from '../services/interestService.js';

function validateProfileId(value, field = 'receiverProfileId') {
  if (typeof value !== 'string' || !value.trim()) {
    throw new ValidationError(`${field} is required.`);
  }
  return value.trim();
}

function assertEligibleTarget(profile) {
  if (!profile || profile.deletedAt) {
    throw new NotFoundError('Target profile not found.');
  }
  if (
    profile.profileStatus !== 'APPROVED' ||
    profile.visibilityMode !== 'MEMBERS_ONLY' ||
    !profile.user?.isActive ||
    profile.user?.isSuspended ||
    profile.user?.deletedAt ||
    !profile.user?.memberships?.length ||
    (profile.completionPercentage ?? 0) < 80
  ) {
    throw new ForbiddenError('Cannot send an interest to an inactive, hidden, or incomplete profile.');
  }
}

function safeInterestProfile(profile) {
  return formatInterestProfile({
    ...profile,
    age: calculateAge(profile.dateOfBirth),
  });
}

export async function sendInterest(req, res, next) {
  try {
    const receiverProfileId = validateProfileId(req.body?.receiverProfileId);
    const message =
      typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 500) : '';

    const senderProfile = await prisma.memberProfile.findUnique({
      where: { userId: req.user.id },
    });

    if (!senderProfile) {
      throw new ValidationError('Please complete your profile before sending interests.');
    }

    if (senderProfile.id === receiverProfileId) {
      throw new ValidationError('You cannot send an interest to your own profile.');
    }

    if (senderProfile.profileStatus !== 'APPROVED') {
      throw new ForbiddenError(
        'Your profile must be approved by the Pastor before you can send interest requests.'
      );
    }

    const receiverProfile = await prisma.memberProfile.findUnique({
      where: { id: receiverProfileId },
      include: {
        educationDetails: true,
        careerDetails: true,
        spiritualDetails: { select: { denominationName: true, churchName: true } },
        photos: { where: { isApproved: true }, orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }], take: 1 },
        user: {
          select: {
            id: true,
            email: true,
            isActive: true,
            isSuspended: true,
            deletedAt: true,
            memberships: { where: { status: 'ACTIVE', expiryDate: { gt: new Date() } } },
          },
        },
      },
    });

    assertEligibleTarget(receiverProfile);

    const blocked = await prisma.blockedUser.findFirst({
      where: {
        OR: [
          { blockerUserId: req.user.id, blockedUserId: receiverProfile.userId },
          { blockerUserId: receiverProfile.userId, blockedUserId: req.user.id },
        ],
      },
    });

    if (blocked) {
      throw new ForbiddenError('Cannot send an interest to a blocked profile.');
    }

    const existing = await findInterestBetween(senderProfile.id, receiverProfileId);
    let interest;

    if (existing) {
      if (existing.senderProfileId !== senderProfile.id) {
        if (existing.status === 'PENDING') {
          throw new ConflictError(
            'This member has already sent you an interest. Open Interest Requests to respond.'
          );
        }
        if (existing.status === 'ACCEPTED') {
          throw new ConflictError('You are already connected with this member.');
        }
        throw new ConflictError('An earlier interest request already exists between these profiles.');
      }

      if (existing.status === 'PENDING') {
        throw new ConflictError('You have already sent an interest to this profile.');
      }
      if (existing.status === 'ACCEPTED') {
        throw new ConflictError('You are already connected with this member.');
      }

      const retryAt = getRetryAvailableAt(existing);
      if (retryAt && retryAt > new Date()) {
        throw new ConflictError(
          `This request was recently declined or cancelled. You can try again after ${retryAt.toLocaleDateString(
            'en-IN'
          )}.`
        );
      }

      interest = await prisma.interest.update({
        where: { id: existing.id },
        data: {
          status: 'PENDING',
          message: message || null,
          respondedAt: null,
        },
      });
    } else {
      interest = await prisma.interest.create({
        data: {
          senderProfileId: senderProfile.id,
          receiverProfileId,
          message: message || null,
          status: 'PENDING',
        },
      });
    }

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
      message: 'Interest request sent successfully.',
      data: {
        ...interest,
        connection: buildInterestState(interest, senderProfile.id),
        profile: safeInterestProfile(receiverProfile),
      },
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
            educationDetails: true,
            careerDetails: true,
            spiritualDetails: { select: { denominationName: true, churchName: true } },
            photos: { where: { isApproved: true }, orderBy: [{ isPrimary: 'desc' }], take: 1 },
          },
        },
      },
    });

    return res.json({
      success: true,
      data: interests.map((interest) => {
        const sender = safeInterestProfile(interest.senderProfile);
        return {
          id: interest.id,
          status: interest.status,
          message: interest.message,
          createdAt: interest.createdAt,
          respondedAt: interest.respondedAt,
          direction: 'RECEIVED',
          canRespond: interest.status === 'PENDING',
          profile: sender,
          senderProfile: sender,
        };
      }),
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
            educationDetails: true,
            careerDetails: true,
            spiritualDetails: { select: { denominationName: true, churchName: true } },
            photos: { where: { isApproved: true }, orderBy: [{ isPrimary: 'desc' }], take: 1 },
          },
        },
      },
    });

    return res.json({
      success: true,
      data: interests.map((interest) => {
        const receiver = safeInterestProfile(interest.receiverProfile);
        return {
          id: interest.id,
          status: interest.status,
          message: interest.message,
          createdAt: interest.createdAt,
          respondedAt: interest.respondedAt,
          direction: 'SENT',
          canCancel: interest.status === 'PENDING',
          profile: receiver,
          receiverProfile: receiver,
        };
      }),
    });
  } catch (err) {
    return next(err);
  }
}

export async function respondToInterest(req, res, next) {
  try {
    const action = String(req.body?.action || '').toUpperCase();
    if (!['ACCEPTED', 'REJECTED'].includes(action)) {
      throw new ValidationError('Action must be ACCEPTED or REJECTED.');
    }

    const myProfile = await prisma.memberProfile.findUnique({ where: { userId: req.user.id } });
    if (!myProfile) {
      throw new NotFoundError('Profile not found.');
    }

    const interest = await prisma.interest.findUnique({
      where: { id: req.params.id },
      include: {
        senderProfile: {
          include: { user: { select: { id: true, email: true } } },
        },
      },
    });

    if (!interest || interest.receiverProfileId !== myProfile.id) {
      throw new NotFoundError('Interest request not found.');
    }
    if (interest.status !== 'PENDING') {
      throw new ConflictError('This interest request has already been handled.');
    }

    const result = await prisma.$transaction(async (txClient) => {
      const claimed = await txClient.interest.updateMany({
        where: {
          id: interest.id,
          receiverProfileId: myProfile.id,
          status: 'PENDING',
        },
        data: {
          status: action,
          respondedAt: new Date(),
        },
      });

      if (claimed.count !== 1) {
        throw new ConflictError('This interest request was already handled by another request.');
      }

      // Legacy or cross-direction duplicate pending rows must not create a
      // second connection for the same pair.
      await txClient.interest.updateMany({
        where: {
          id: { not: interest.id },
          status: 'PENDING',
          OR: [
            {
              senderProfileId: interest.senderProfileId,
              receiverProfileId: interest.receiverProfileId,
            },
            {
              senderProfileId: interest.receiverProfileId,
              receiverProfileId: interest.senderProfileId,
            },
          ],
        },
        data: { status: 'CANCELLED', respondedAt: new Date() },
      });

      let match = null;
      if (action === 'ACCEPTED') {
        const [memberAId, memberBId] = [interest.senderProfileId, interest.receiverProfileId].sort();
        match = await txClient.match.upsert({
          where: { memberAId_memberBId: { memberAId, memberBId } },
          update: { isActive: true },
          create: {
            memberAId,
            memberBId,
            conversation: { create: {} },
          },
          include: { conversation: true },
        });
      }

      const updated = await txClient.interest.findUnique({ where: { id: interest.id } });
      return { updated, match };
    });

    if (action === 'ACCEPTED') {
      await Promise.all([
        createNotification({
          userId: interest.senderProfile.userId,
          type: 'INTEREST_ACCEPTED',
          title: 'Interest Accepted - New Match!',
          message: `${myProfile.displayName} (${myProfile.matrimonyId}) accepted your interest. You now have a mutual match.`,
          link: `/profiles/${myProfile.id}`,
          sendMail: true,
          userEmail: interest.senderProfile.user.email,
        }),
        createNotification({
          userId: req.user.id,
          type: 'INTEREST_ACCEPTED_RECEIVER',
          title: 'You Accepted an Interest',
          message: `You and ${interest.senderProfile.displayName} (${interest.senderProfile.matrimonyId}) are now connected. Contact details can be shared according to each member's privacy preference.`,
          link: `/profiles/${interest.senderProfileId}`,
          sendMail: false,
        }),
      ]);
    } else {
      await createNotification({
        userId: interest.senderProfile.userId,
        type: 'INTEREST_REJECTED',
        title: 'Interest Request Declined',
        message: `${myProfile.displayName} declined your interest request. Your contact details were not shared.`,
        link: '/interests/sent',
        sendMail: false,
      });
    }

    return res.json({
      success: true,
      message: action === 'ACCEPTED' ? 'Interest accepted.' : 'Interest declined.',
      data: {
        interest: result.updated,
        match: result.match,
        contactUnlocked: action === 'ACCEPTED',
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function cancelInterest(req, res, next) {
  try {
    const myProfile = await prisma.memberProfile.findUnique({ where: { userId: req.user.id } });
    if (!myProfile) {
      throw new NotFoundError('Profile not found.');
    }

    const interest = await prisma.interest.findUnique({
      where: { id: req.params.id },
      include: {
        receiverProfile: {
          include: { user: { select: { id: true, email: true } } },
        },
      },
    });

    if (!interest || interest.senderProfileId !== myProfile.id) {
      throw new NotFoundError('Interest request not found.');
    }
    if (interest.status !== 'PENDING') {
      throw new ConflictError('Only pending interest requests can be cancelled.');
    }

    const result = await prisma.interest.updateMany({
      where: {
        id: interest.id,
        senderProfileId: myProfile.id,
        status: 'PENDING',
      },
      data: {
        status: 'CANCELLED',
        respondedAt: new Date(),
      },
    });

    if (result.count !== 1) {
      throw new ConflictError('This interest request has already been handled.');
    }

    await createNotification({
      userId: interest.receiverProfile.userId,
      type: 'INTEREST_CANCELLED',
      title: 'Interest Request Withdrawn',
      message: `${myProfile.displayName} withdrew their interest request.`,
      link: '/interests/received',
      sendMail: false,
    });

    return res.json({
      success: true,
      message: 'Interest request cancelled.',
      data: { id: interest.id, status: 'CANCELLED' },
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
            educationDetails: true,
            careerDetails: true,
            spiritualDetails: { select: { denominationName: true } },
            photos: { where: { isApproved: true }, orderBy: [{ isPrimary: 'desc' }], take: 1 },
          },
        },
        memberB: {
          include: {
            educationDetails: true,
            careerDetails: true,
            spiritualDetails: { select: { denominationName: true } },
            photos: { where: { isApproved: true }, orderBy: [{ isPrimary: 'desc' }], take: 1 },
          },
        },
        conversation: true,
      },
    });

    const formatted = matches.map((match) => {
      const partner = match.memberAId === myProfile.id ? match.memberB : match.memberA;
      return {
        matchId: match.id,
        matchedAt: match.matchedAt,
        conversationId: match.conversation?.id || null,
        contactUnlocked: true,
        partner: safeInterestProfile(partner),
      };
    });

    return res.json({ success: true, data: formatted });
  } catch (err) {
    return next(err);
  }
}

export async function toggleShortlist(req, res, next) {
  try {
    const targetProfileId = validateProfileId(req.body?.targetProfileId, 'targetProfileId');
    const myProfile = await prisma.memberProfile.findUnique({ where: { userId: req.user.id } });
    if (!myProfile) {
      throw new ValidationError('Complete your profile first.');
    }
    if (myProfile.id === targetProfileId) {
      throw new ValidationError('You cannot shortlist your own profile.');
    }

    const target = await prisma.memberProfile.findUnique({ where: { id: targetProfileId } });
    if (!target || target.profileStatus !== 'APPROVED' || target.deletedAt) {
      throw new NotFoundError('Profile not found.');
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
            educationDetails: true,
            careerDetails: true,
            spiritualDetails: { select: { denominationName: true, churchName: true } },
            photos: { where: { isApproved: true }, orderBy: [{ isPrimary: 'desc' }], take: 1 },
          },
        },
      },
    });

    return res.json({
      success: true,
      data: list.map((shortlist) => ({
        id: shortlist.id,
        createdAt: shortlist.createdAt,
        profile: safeInterestProfile(shortlist.targetProfile),
      })),
    });
  } catch (err) {
    return next(err);
  }
}

export async function reportProfile(req, res, next) {
  try {
    const reportedProfileId = validateProfileId(req.body?.reportedProfileId, 'reportedProfileId');
    const reason = String(req.body?.reason || '').trim();
    const details = String(req.body?.details || '').trim();

    if (reason.length < 5) {
      throw new ValidationError('Please provide a reason for reporting this profile.');
    }

    const myProfile = await prisma.memberProfile.findUnique({ where: { userId: req.user.id } });
    if (myProfile?.id === reportedProfileId) {
      throw new ValidationError('You cannot report your own profile.');
    }

    const target = await prisma.memberProfile.findUnique({ where: { id: reportedProfileId } });
    if (!target || target.deletedAt) {
      throw new NotFoundError('Profile not found.');
    }

    const report = await prisma.profileReport.create({
      data: {
        reporterUserId: req.user.id,
        reportedProfileId,
        reason,
        details: details || null,
      },
    });

    await notifyAllAdmins({
      type: 'ADMIN_PROFILE_REPORTED',
      title: 'Profile Reported for Review',
      message: `A member reported a profile for: ${reason}`,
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
    const targetProfileId = validateProfileId(req.body?.targetProfileId, 'targetProfileId');
    const reason = String(req.body?.reason || '').trim();
    const target = await prisma.memberProfile.findUnique({ where: { id: targetProfileId } });
    if (!target) {
      throw new NotFoundError('Profile not found.');
    }
    if (target.userId === req.user.id) {
      throw new ValidationError('You cannot block your own profile.');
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
