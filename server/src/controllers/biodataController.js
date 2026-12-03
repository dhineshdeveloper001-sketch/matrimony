import prisma from '../config/prisma.js';
import { NotFoundError, ForbiddenError } from '../utils/errors.js';
import { generateBiodataPdfBuffer } from '../services/biodataPdfService.js';

export async function downloadMyBiodata(req, res, next) {
  try {
    const includeBaptism = req.query.includeBaptism === 'true';
    const lang = req.query.lang === 'ta' ? 'ta' : 'en';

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
      throw new NotFoundError('Complete your profile before generating a biodata PDF.');
    }

    if (includeBaptism) {
      await prisma.userConsent.create({
        data: {
          userId: req.user.id,
          consentType: 'BIODATA_BAPTISM',
          granted: true,
          ipAddress: req.ip,
        },
      });
    }

    const pdfBuffer = await generateBiodataPdfBuffer(profile, { includeBaptism, lang });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${profile.matrimonyId}-Biodata.pdf"`
    );
    return res.send(pdfBuffer);
  } catch (err) {
    return next(err);
  }
}

export async function downloadMemberBiodata(req, res, next) {
  try {
    const profile = await prisma.memberProfile.findUnique({
      where: { id: req.params.id },
      include: {
        educationDetails: true,
        careerDetails: true,
        spiritualDetails: true,
        familyDetails: true,
        partnerPreferences: true,
        user: { select: { deletedAt: true, isSuspended: true, isActive: true } },
      },
    });

    const isSelf = profile?.userId === req.user.id;
    const isAdmin = req.user.role === 'PASTOR_ADMIN';
    if (
      !profile ||
      profile.deletedAt ||
      profile.user.deletedAt ||
      profile.user.isSuspended ||
      !profile.user.isActive ||
      profile.profileStatus !== 'APPROVED'
    ) {
      throw new ForbiddenError('Biodata is only available for active, approved profiles.');
    }

    if (!isSelf && !isAdmin) {
      if (profile.visibilityMode !== 'MEMBERS_ONLY') {
        throw new ForbiddenError('This member has hidden their profile.');
      }
      const blocked = await prisma.blockedUser.findFirst({
        where: {
          OR: [
            { blockerUserId: req.user.id, blockedUserId: profile.userId },
            { blockerUserId: profile.userId, blockedUserId: req.user.id },
          ],
        },
      });
      if (blocked) {
        throw new ForbiddenError('Biodata is not available for this member.');
      }
    }

    const pdfBuffer = await generateBiodataPdfBuffer(profile, {
      includeBaptism: false,
      lang: req.query.lang === 'ta' ? 'ta' : 'en',
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${profile.matrimonyId}-Biodata.pdf"`
    );
    return res.send(pdfBuffer);
  } catch (err) {
    return next(err);
  }
}

export async function getPublicMetadata(_req, res, next) {
  try {
    const [denominations, churches, websiteSetting] = await Promise.all([
      prisma.denomination.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
      prisma.church.findMany({ where: { isActive: true, isVerified: true }, orderBy: { name: 'asc' } }),
      prisma.systemSetting.findUnique({ where: { key: 'website_content' } }),
    ]);

    return res.json({
      success: true,
      data: {
        denominations,
        churches,
        websiteContent: websiteSetting?.value || null,
      },
    });
  } catch (err) {
    return next(err);
  }
}
