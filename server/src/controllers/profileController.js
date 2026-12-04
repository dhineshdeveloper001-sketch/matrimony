import crypto from 'crypto';
import prisma from '../config/prisma.js';
import { calculateAge, validateLegalMarriageAge } from '../utils/age.js';
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../utils/errors.js';
import {
  basicDetailsSchema,
  educationCareerSchema,
  spiritualDetailsSchema,
  familyDetailsSchema,
  partnerPreferencesSchema,
} from '../validators/profileValidator.js';
import { saveProfilePhoto, savePrivateDocument, deleteProfilePhotoAsset } from '../services/uploadService.js';
import { createNotification, notifyAllAdmins } from '../services/notificationService.js';
import {
  buildInterestState,
  findInterestBetween,
  isAcceptedConnection,
} from '../services/interestService.js';
import { logAdminAction } from '../services/auditService.js';

function generateMatrimonyId() {
  const year = new Date().getFullYear();
  const suffix = crypto.randomInt(100000, 999999);
  return `CM${year}-${suffix}`;
}

function computeCompletion(profile) {
  if (!profile) return 0;
  let score = 20; // basic details exist
  if (profile.educationDetails) score += 15;
  if (profile.careerDetails) score += 15;
  if (profile.spiritualDetails) score += 20;
  if (profile.familyDetails) score += 15;
  if (profile.partnerPreferences) score += 10;
  if (profile.photos && profile.photos.length > 0) score += 5;
  return Math.min(100, score);
}

export async function getMyProfile(req, res, next) {
  try {
    const profile = await prisma.memberProfile.findUnique({
      where: { userId: req.user.id },
      include: {
        educationDetails: true,
        careerDetails: true,
        spiritualDetails: true,
        familyDetails: true,
        partnerPreferences: true,
        photos: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }] },
        documents: {
          select: {
            id: true,
            documentType: true,
            fileName: true,
            verificationStatus: true,
            reviewNotes: true,
            createdAt: true,
          },
        },
      },
    });

    return res.json({
      success: true,
      data: profile
        ? { ...profile, age: calculateAge(profile.dateOfBirth) }
        : null,
    });
  } catch (err) {
    return next(err);
  }
}

export async function upsertMyProfile(req, res, next) {
  try {
    const {
      basic,
      educationCareer,
      spiritual,
      family,
      preferences,
      visibilityMode,
      showPhoneToMatches,
    } = req.body;

    const existing = await prisma.memberProfile.findUnique({
      where: { userId: req.user.id },
    });

    let profileId = existing?.id;

    if (basic) {
      const parsedBasic = basicDetailsSchema.parse(basic);
      const displayName =
        parsedBasic.displayName ||
        `${parsedBasic.fullName.split(' ')[0]} ${parsedBasic.fullName.split(' ').slice(1).map((n) => `${n[0]}.`).join(' ')}`.trim();

      if (existing) {
        await prisma.memberProfile.update({
          where: { id: existing.id },
          data: {
            ...parsedBasic,
            displayName,
            dateOfBirth: new Date(parsedBasic.dateOfBirth),
            lastActiveAt: new Date(),
          },
        });
      } else {
        const created = await prisma.memberProfile.create({
          data: {
            userId: req.user.id,
            matrimonyId: generateMatrimonyId(),
            ...parsedBasic,
            displayName,
            dateOfBirth: new Date(parsedBasic.dateOfBirth),
            profileStatus: 'DRAFT',
          },
        });
        profileId = created.id;
      }
    }

    if (!profileId) {
      throw new ValidationError('Basic personal details must be completed first.');
    }

    if (typeof visibilityMode === 'string' || typeof showPhoneToMatches === 'boolean') {
      await prisma.memberProfile.update({
        where: { id: profileId },
        data: {
          ...(visibilityMode ? { visibilityMode } : {}),
          ...(typeof showPhoneToMatches === 'boolean' ? { showPhoneToMatches } : {}),
        },
      });
    }

    if (educationCareer) {
      const ec = educationCareerSchema.parse(educationCareer);
      await prisma.educationDetails.upsert({
        where: { profileId },
        update: {
          highestEducation: ec.highestEducation,
          degree: ec.degree,
          collegeUniversity: ec.collegeUniversity,
        },
        create: {
          profileId,
          highestEducation: ec.highestEducation,
          degree: ec.degree,
          collegeUniversity: ec.collegeUniversity,
        },
      });

      await prisma.careerDetails.upsert({
        where: { profileId },
        update: {
          profession: ec.profession,
          companyName: ec.companyName || null,
          workingLocation: ec.workingLocation,
          annualIncomeRange: ec.annualIncomeRange,
          employmentType: ec.employmentType,
        },
        create: {
          profileId,
          profession: ec.profession,
          companyName: ec.companyName || null,
          workingLocation: ec.workingLocation,
          annualIncomeRange: ec.annualIncomeRange,
          employmentType: ec.employmentType,
        },
      });
    }

    if (spiritual) {
      const sp = spiritualDetailsSchema.parse(spiritual);
      const denom = await prisma.denomination.findUnique({
        where: { name: sp.denominationName },
      });

      await prisma.spiritualDetails.upsert({
        where: { profileId },
        update: {
          denominationId: denom?.id || null,
          denominationName: sp.denominationName,
          churchName: sp.churchName,
          churchLocation: sp.churchLocation,
          diocese: sp.diocese || null,
          parish: sp.parish || null,
          pastorName: sp.pastorName || null,
          pastorContactPrivate: sp.pastorContactPrivate || null,
          isBaptized: sp.isBaptized,
          baptismDate: sp.baptismDate ? new Date(sp.baptismDate) : null,
          baptismChurch: sp.baptismChurch || null,
          baptismType: sp.baptismType || null,
          salvationExperience: sp.salvationExperience || null,
          faithTestimony: sp.faithTestimony || null,
          churchAttendance: sp.churchAttendance,
          ministryInvolvement: sp.ministryInvolvement,
          willingForPrayer: sp.willingForPrayer,
          spiritualConsent: sp.spiritualConsent,
        },
        create: {
          profileId,
          denominationId: denom?.id || null,
          denominationName: sp.denominationName,
          churchName: sp.churchName,
          churchLocation: sp.churchLocation,
          diocese: sp.diocese || null,
          parish: sp.parish || null,
          pastorName: sp.pastorName || null,
          pastorContactPrivate: sp.pastorContactPrivate || null,
          isBaptized: sp.isBaptized,
          baptismDate: sp.baptismDate ? new Date(sp.baptismDate) : null,
          baptismChurch: sp.baptismChurch || null,
          baptismType: sp.baptismType || null,
          salvationExperience: sp.salvationExperience || null,
          faithTestimony: sp.faithTestimony || null,
          churchAttendance: sp.churchAttendance,
          ministryInvolvement: sp.ministryInvolvement,
          willingForPrayer: sp.willingForPrayer,
          spiritualConsent: sp.spiritualConsent,
        },
      });

      await prisma.userConsent.create({
        data: {
          userId: req.user.id,
          consentType: 'SPIRITUAL_DATA',
          granted: true,
          ipAddress: req.ip,
        },
      });
    }

    if (family) {
      const fam = familyDetailsSchema.parse(family);
      await prisma.familyDetails.upsert({
        where: { profileId },
        update: fam,
        create: { profileId, ...fam },
      });
    }

    if (preferences) {
      const pref = partnerPreferencesSchema.parse(preferences);
      await prisma.partnerPreferences.upsert({
        where: { profileId },
        update: pref,
        create: { profileId, ...pref },
      });
    }

    const updated = await prisma.memberProfile.findUnique({
      where: { id: profileId },
      include: {
        educationDetails: true,
        careerDetails: true,
        spiritualDetails: true,
        familyDetails: true,
        partnerPreferences: true,
        photos: true,
      },
    });

    const completionPercentage = computeCompletion(updated);
    await prisma.memberProfile.update({
      where: { id: profileId },
      data: { completionPercentage },
    });

    return res.json({
      success: true,
      message: 'Profile details saved successfully.',
      data: {
        ...updated,
        completionPercentage,
        age: calculateAge(updated.dateOfBirth),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function submitProfile(req, res, next) {
  try {
    if (!req.user.isEmailVerified) {
      throw new ForbiddenError('Please verify your email address before submitting your profile.');
    }

    const profile = await prisma.memberProfile.findUnique({
      where: { userId: req.user.id },
      include: {
        educationDetails: true,
        careerDetails: true,
        spiritualDetails: true,
        familyDetails: true,
        partnerPreferences: true,
      },
    });

    if (!profile) {
      throw new ValidationError('Please complete your profile details before submitting.');
    }

    const ageCheck = validateLegalMarriageAge(profile.gender, profile.dateOfBirth);
    if (!ageCheck.valid) {
      throw new ValidationError(ageCheck.message);
    }

    if (!profile.educationDetails || !profile.careerDetails || !profile.spiritualDetails || !profile.familyDetails) {
      throw new ValidationError('Please complete Personal, Education/Career, Spiritual, and Family sections before submitting.');
    }

    // Record mandatory consents
    const consentTypes = ['ACCURACY', 'PHOTO_SUBMIT', 'PRIVACY_TERMS', 'NO_GUARANTEE'];
    await prisma.userConsent.createMany({
      data: consentTypes.map((consentType) => ({
        userId: req.user.id,
        consentType,
        granted: true,
        ipAddress: req.ip,
      })),
    });

    const completedPayment = await prisma.paymentTransaction.findFirst({
      where: {
        userId: req.user.id,
        // Test-mode transactions intentionally activate membership without a
        // real gateway payment, so they must also queue the profile for review.
        status: { in: ['SUCCESS', 'TEST_MODE'] },
      },
    });

    const nextStatus = completedPayment ? 'PENDING_APPROVAL' : 'PENDING_PAYMENT';

    const updated = await prisma.memberProfile.update({
      where: { id: profile.id },
      data: {
        profileStatus: nextStatus,
        submittedAt: new Date(),
      },
    });

    await createNotification({
      userId: req.user.id,
      type: 'PROFILE_SUBMITTED',
      title: 'Profile Submitted',
      message:
        nextStatus === 'PENDING_PAYMENT'
          ? 'Your profile has been submitted. Please complete the ₹1,000 annual membership payment to proceed to Pastor verification.'
          : 'Your profile has been submitted for Pastor verification.',
      link: nextStatus === 'PENDING_PAYMENT' ? '/membership' : '/dashboard',
      sendMail: true,
      userEmail: req.user.email,
    });

    if (nextStatus === 'PENDING_APPROVAL') {
      await notifyAllAdmins({
        type: 'ADMIN_PENDING_PROFILE',
        title: 'Profile Ready for Pastor Verification',
        message: `${profile.fullName} (${profile.matrimonyId}) has submitted their profile for approval.`,
        link: `/admin/members/${profile.id}`,
      });
    }

    return res.json({
      success: true,
      message: 'Profile submitted successfully.',
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getProfileById(req, res, next) {
  try {
    const { id } = req.params;
    const isAdmin = req.user.role === 'PASTOR_ADMIN';

    const profile = await prisma.memberProfile.findFirst({
      where: {
        OR: [{ id }, { matrimonyId: id }],
        deletedAt: null,
      },
      include: {
        user: {
          select: {
            id: true,
            isEmailVerified: true,
            isPhoneVerified: true,
            isActive: true,
            isSuspended: true,
            deletedAt: true,
          },
        },
        educationDetails: true,
        careerDetails: true,
        spiritualDetails: true,
        familyDetails: true,
        partnerPreferences: true,
        photos: { where: { isApproved: true }, orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }] },
      },
    });

    if (!profile) {
      throw new NotFoundError('Profile not found.');
    }

    const isOwner = profile.userId === req.user.id;
    if (
      !isOwner &&
      !isAdmin &&
      (profile.profileStatus !== 'APPROVED' ||
        profile.visibilityMode !== 'MEMBERS_ONLY' ||
        profile.user.deletedAt ||
        profile.user.isSuspended ||
        !profile.user.isActive)
    ) {
      throw new ForbiddenError('This profile is not currently available.');
    }

    // Contact details are never included here. They are served only by the
    // dedicated contact endpoint after an accepted connection is verified.
    let viewerProfile = null;
    let interest = null;
    if (!isOwner && !isAdmin) {
      // Run the independent safety and viewer lookups together.
      const [blocked, viewer] = await Promise.all([
        prisma.blockedUser.findFirst({
          where: {
            OR: [
              { blockerUserId: req.user.id, blockedUserId: profile.userId },
              { blockerUserId: profile.userId, blockedUserId: req.user.id },
            ],
          },
          select: { id: true },
        }),
        prisma.memberProfile.findUnique({
          where: { userId: req.user.id },
          select: { id: true },
        }),
      ]);
      if (blocked) {
        throw new ForbiddenError('You cannot view this profile.');
      }
      viewerProfile = viewer;
      if (viewerProfile) {
        interest = await findInterestBetween(viewerProfile.id, profile.id);
      }

      // View counters are analytics, not part of the response. Do not make the
      // member wait for this write.
      void prisma.memberProfile
        .update({
          where: { id: profile.id },
          data: { profileViews: { increment: 1 } },
        })
        .catch(() => {});
    }

    // Never expose private pastor contact or baptism private details to non-admin non-owners unless consented
    const sanitizedSpiritual = profile.spiritualDetails
      ? {
          ...profile.spiritualDetails,
          pastorContactPrivate:
            isOwner || isAdmin ? profile.spiritualDetails.pastorContactPrivate : undefined,
        }
      : null;

    const isMatched = isAcceptedConnection(interest);
    const interestState = buildInterestState(interest, viewerProfile?.id);
    const contactAccess = isOwner
      ? { canView: true, reason: 'OWNER' }
      : isAdmin
      ? { canView: true, reason: 'ADMIN' }
      : isMatched
      ? profile.showPhoneToMatches
        ? { canView: true, reason: 'CONNECTED' }
        : { canView: false, reason: 'NOT_SHARED' }
      : { canView: false, reason: 'NOT_CONNECTED' };

    const { user: profileUser, ...profileData } = profile;

    return res.json({
      success: true,
      data: {
        ...profileData,
        age: calculateAge(profile.dateOfBirth),
        spiritualDetails: sanitizedSpiritual,
        isMatched,
        interest: {
          ...interestState,
          canSendInterest: !isOwner && !isAdmin && interestState.canSendInterest,
        },
        contactAccess,
        badges: {
          phoneVerified: profileUser.isPhoneVerified,
          emailVerified: profileUser.isEmailVerified,
          pastorVerified: profile.isPastorVerified,
          idVerified: profile.isIdVerified,
          churchVerified: profile.isChurchVerified,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getProfileContact(req, res, next) {
  try {
    const { id } = req.params;
    const isAdmin = req.user.role === 'PASTOR_ADMIN';

    const profile = await prisma.memberProfile.findFirst({
      where: {
        OR: [{ id }, { matrimonyId: id }],
        deletedAt: null,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            phone: true,
            isEmailVerified: true,
            isPhoneVerified: true,
            isActive: true,
            isSuspended: true,
            deletedAt: true,
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundError('Profile not found.');
    }

    const isOwner = profile.userId === req.user.id;

    if (!isOwner && !isAdmin) {
      if (
        profile.profileStatus !== 'APPROVED' ||
        profile.visibilityMode !== 'MEMBERS_ONLY' ||
        profile.user.deletedAt ||
        profile.user.isSuspended ||
        !profile.user.isActive
      ) {
        throw new ForbiddenError('This profile is not currently available.');
      }

      const viewerProfile = await prisma.memberProfile.findUnique({
        where: { userId: req.user.id },
      });
      const interest = viewerProfile
        ? await findInterestBetween(viewerProfile.id, profile.id)
        : null;

      if (!isAcceptedConnection(interest)) {
        throw new ForbiddenError(
          'Contact details will be available after the interest request is accepted.'
        );
      }
      if (!profile.showPhoneToMatches) {
        throw new ForbiddenError(
          'This member has chosen not to share contact details with matched members.'
        );
      }
    }

    if (isAdmin && !isOwner) {
      await logAdminAction({
        adminId: req.user.id,
        action: 'MEMBER_CONTACT_VIEWED',
        targetType: 'PROFILE',
        targetId: profile.id,
        details: { fields: ['email', 'phone'], matrimonyId: profile.matrimonyId },
        ipAddress: req.ip,
      });
    }

    return res.json({
      success: true,
      data: {
        phone: profile.user.phone || null,
        email: profile.user.email || null,
        isPhoneVerified: profile.user.isPhoneVerified,
        isEmailVerified: profile.user.isEmailVerified,
        sharedByPreference: isOwner || isAdmin ? true : Boolean(profile.showPhoneToMatches),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function uploadPhoto(req, res, next) {
  try {
    const profile = await prisma.memberProfile.findUnique({
      where: { userId: req.user.id },
    });
    if (!profile) {
      throw new ValidationError('Create your basic profile before uploading photos.');
    }

    const photoType = ['PROFILE', 'ADDITIONAL', 'FAMILY'].includes(req.body.photoType)
      ? req.body.photoType
      : 'ADDITIONAL';

    const saved = await saveProfilePhoto(req.file);

    if (photoType === 'PROFILE') {
      await prisma.profilePhoto.updateMany({
        where: { profileId: profile.id, isPrimary: true },
        data: { isPrimary: false },
      });
    }

    const photo = await prisma.profilePhoto.create({
      data: {
        profileId: profile.id,
        url: saved.url,
        publicId: saved.publicId,
        photoType,
        isPrimary: photoType === 'PROFILE',
      },
    });

    return res.status(201).json({
      success: true,
      message: 'Photo uploaded successfully.',
      data: photo,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deletePhoto(req, res, next) {
  try {
    const photo = await prisma.profilePhoto.findUnique({
      where: { id: req.params.id },
      include: { profile: true },
    });

    if (!photo) {
      throw new NotFoundError('Photo not found.');
    }
    if (photo.profile.userId !== req.user.id && req.user.role !== 'PASTOR_ADMIN') {
      throw new ForbiddenError('Cannot delete another member’s photo.');
    }

    await deleteProfilePhotoAsset(photo.publicId);
    await prisma.profilePhoto.delete({ where: { id: photo.id } });
    return res.json({ success: true, message: 'Photo deleted.' });
  } catch (err) {
    return next(err);
  }
}

export async function uploadVerificationDocument(req, res, next) {
  try {
    const profile = await prisma.memberProfile.findUnique({
      where: { userId: req.user.id },
    });
    if (!profile) {
      throw new ValidationError('Create your basic profile before uploading verification documents.');
    }

    const documentType = ['IDENTITY_PROOF', 'CHURCH_LETTER', 'PAYMENT_RECEIPT', 'OTHER'].includes(
      req.body.documentType
    )
      ? req.body.documentType
      : 'IDENTITY_PROOF';

    const saved = await savePrivateDocument(req.file);

    const doc = await prisma.verificationDocument.create({
      data: {
        profileId: profile.id,
        documentType,
        fileName: saved.fileName,
        storagePath: saved.storagePath,
        mimeType: saved.mimeType,
        fileSize: saved.fileSize,
      },
      select: {
        id: true,
        documentType: true,
        fileName: true,
        verificationStatus: true,
        createdAt: true,
      },
    });

    return res.status(201).json({
      success: true,
      message: 'Verification document uploaded securely for Pastor/Admin review.',
      data: doc,
    });
  } catch (err) {
    return next(err);
  }
}

export async function exportMyData(req, res, next) {
  try {
    const userData = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        registeringAs: true,
        createdAt: true,
        consents: true,
        profile: {
          include: {
            educationDetails: true,
            careerDetails: true,
            spiritualDetails: true,
            familyDetails: true,
            partnerPreferences: true,
          },
        },
        memberships: true,
        paymentTransactions: {
          select: {
            id: true,
            amountInr: true,
            paymentMethod: true,
            status: true,
            paidAt: true,
            createdAt: true,
          },
        },
      },
    });

    return res.json({
      success: true,
      exportedAt: new Date().toISOString(),
      data: userData,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteMyAccount(req, res, next) {
  try {
    const now = new Date();
    await prisma.$transaction([
      prisma.user.update({
        where: { id: req.user.id },
        data: { isActive: false, deletedAt: now },
      }),
      prisma.memberProfile.updateMany({
        where: { userId: req.user.id },
        data: { deletedAt: now, visibilityMode: 'HIDDEN' },
      }),
      prisma.refreshToken.updateMany({
        where: { userId: req.user.id },
        data: { isRevoked: true },
      }),
    ]);

    res.clearCookie('refreshToken', { path: '/api/auth' });
    return res.json({
      success: true,
      message: 'Your account and profile have been deactivated and scheduled for deletion.',
    });
  } catch (err) {
    return next(err);
  }
}
