import prisma from '../config/prisma.js';
import { calculateAge } from '../utils/age.js';
import { DEFAULT_MATCHING_WEIGHTS } from '../constants/matrimony.js';
import { computeCompatibilityScore } from '../services/matchingService.js';
import { parseOptionalInt, parsePositiveInt } from '../utils/query.js';
import { ValidationError } from '../utils/errors.js';
import { buildInterestState } from '../services/interestService.js';

const FEATURED_CACHE_TTL_MS = 30_000;
const featuredCache = { expiresAt: 0, data: null };

// Only the fields used by the public profile card are fetched. This avoids
// transferring private/irrelevant columns and keeps the JSON payload small.
const PUBLIC_CARD_SELECT = {
  id: true,
  matrimonyId: true,
  displayName: true,
  gender: true,
  dateOfBirth: true,
  heightCm: true,
  maritalStatus: true,
  currentLocation: true,
  district: true,
  state: true,
  country: true,
  aboutMe: true,
  isPastorVerified: true,
  isIdVerified: true,
  isChurchVerified: true,
  lastActiveAt: true,
  educationDetails: { select: { highestEducation: true, degree: true } },
  careerDetails: { select: { profession: true } },
  spiritualDetails: {
    select: {
      denominationName: true,
      churchName: true,
      churchAttendance: true,
      willingForPrayer: true,
    },
  },
  photos: {
    where: { isApproved: true },
    orderBy: [{ isPrimary: 'desc' }],
    select: { url: true, isPrimary: true },
  },
};

function formatPublicCard(profile, interest = null, viewerProfileId = null) {
  const primaryPhoto = profile.photos?.find((p) => p.isPrimary) || profile.photos?.[0];
  return {
    id: profile.id,
    matrimonyId: profile.matrimonyId,
    displayName: profile.displayName,
    gender: profile.gender,
    age: calculateAge(profile.dateOfBirth),
    heightCm: profile.heightCm,
    maritalStatus: profile.maritalStatus,
    currentLocation: profile.currentLocation,
    district: profile.district,
    state: profile.state,
    country: profile.country,
    education: profile.educationDetails?.highestEducation || profile.educationDetails?.degree || '-',
    profession: profile.careerDetails?.profession || '-',
    denomination: profile.spiritualDetails?.denominationName || '-',
    churchName: profile.spiritualDetails?.churchName || '-',
    aboutMe: profile.aboutMe ? profile.aboutMe.slice(0, 180) : null,
    isPastorVerified: profile.isPastorVerified,
    isIdVerified: profile.isIdVerified,
    isChurchVerified: profile.isChurchVerified,
    photoUrl: primaryPhoto?.url || null,
    lastActiveAt: profile.lastActiveAt,
    interest: buildInterestState(interest, viewerProfileId),
  };
}

async function getInterestMap(viewerUserId, profileIds, knownViewerProfileId = null) {
  let myProfileId = knownViewerProfileId;
  if (!myProfileId) {
    const myProfile = await prisma.memberProfile.findUnique({
      where: { userId: viewerUserId },
      select: { id: true },
    });
    myProfileId = myProfile?.id || null;
  }
  if (!myProfileId || !profileIds.length) {
    return { myProfileId, map: new Map() };
  }

  const interests = await prisma.interest.findMany({
    where: {
      OR: [
        { senderProfileId: myProfileId, receiverProfileId: { in: profileIds } },
        { receiverProfileId: myProfileId, senderProfileId: { in: profileIds } },
      ],
    },
    select: {
      id: true,
      senderProfileId: true,
      receiverProfileId: true,
      status: true,
      createdAt: true,
      respondedAt: true,
      updatedAt: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  const map = new Map();
  for (const interest of interests) {
    const otherId =
      interest.senderProfileId === myProfileId
        ? interest.receiverProfileId
        : interest.senderProfileId;
    if (!map.has(otherId)) map.set(otherId, interest);
  }
  return { myProfileId, map };
}

export async function getFeaturedProfiles(req, res, next) {
  try {
    const now = Date.now();
    if (featuredCache.data && featuredCache.expiresAt > now) {
      res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
      return res.json({ success: true, data: featuredCache.data });
    }

    const profiles = await prisma.memberProfile.findMany({
      where: {
        profileStatus: 'APPROVED',
        visibilityMode: 'MEMBERS_ONLY',
        deletedAt: null,
        completionPercentage: { gte: 80 },
        educationDetails: { isNot: null },
        careerDetails: { isNot: null },
        spiritualDetails: { isNot: null },
        familyDetails: { isNot: null },
        user: {
          isActive: true,
          isSuspended: false,
          deletedAt: null,
          memberships: {
            some: { status: 'ACTIVE', expiryDate: { gt: new Date() } },
          },
        },
      },
      take: 6,
      orderBy: { verifiedAt: 'desc' },
      select: PUBLIC_CARD_SELECT,
    });

    const data = profiles.map(formatPublicCard);
    featuredCache.data = data;
    featuredCache.expiresAt = now + FEATURED_CACHE_TTL_MS;
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function searchProfiles(req, res, next) {
  try {
    const page = parsePositiveInt(req.query.page, 1);
    const limit = parsePositiveInt(req.query.limit, 12, 30);
    const skip = (page - 1) * limit;

    const {
      gender,
      minAge,
      maxAge,
      minHeight,
      maxHeight,
      denomination,
      church,
      diocese,
      parish,
      isBaptized,
      maritalStatus,
      education,
      profession,
      occupation,
      income,
      state,
      district,
      country,
      motherTongue,
      sortBy = 'latest',
    } = req.query;

    const minAgeValue = parseOptionalInt(minAge, 'minAge', { min: 18, max: 100 });
    const maxAgeValue = parseOptionalInt(maxAge, 'maxAge', { min: 18, max: 100 });
    const minHeightValue = parseOptionalInt(minHeight, 'minHeight', { min: 100, max: 250 });
    const maxHeightValue = parseOptionalInt(maxHeight, 'maxHeight', { min: 100, max: 250 });

    if (minAgeValue !== null && maxAgeValue !== null && minAgeValue > maxAgeValue) {
      throw new ValidationError('minAge cannot be greater than maxAge.');
    }
    if (minHeightValue !== null && maxHeightValue !== null && minHeightValue > maxHeightValue) {
      throw new ValidationError('minHeight cannot be greater than maxHeight.');
    }
    if (gender && !['MALE', 'FEMALE'].includes(gender)) {
      throw new ValidationError('gender must be MALE or FEMALE.');
    }
    if (
      maritalStatus &&
      !['NEVER_MARRIED', 'DIVORCED', 'WIDOWED', 'OTHER'].includes(maritalStatus)
    ) {
      throw new ValidationError('Invalid marital status filter.');
    }

    const blockedRows = await prisma.blockedUser.findMany({
      where: {
        OR: [{ blockerUserId: req.user.id }, { blockedUserId: req.user.id }],
      },
      select: { blockerUserId: true, blockedUserId: true },
    });
    const excludedUserIds = [
      req.user.id,
      ...blockedRows.map((b) => (b.blockerUserId === req.user.id ? b.blockedUserId : b.blockerUserId)),
    ];

    const now = new Date();
    const dobFilter = {};
    if (minAgeValue !== null) {
      dobFilter.lte = new Date(now.getFullYear() - minAgeValue, now.getMonth(), now.getDate());
    }
    if (maxAgeValue !== null) {
      dobFilter.gte = new Date(now.getFullYear() - maxAgeValue - 1, now.getMonth(), now.getDate());
    }

    const professionFilter = profession || occupation;

    const where = {
      userId: { notIn: excludedUserIds },
      profileStatus: 'APPROVED',
      visibilityMode: 'MEMBERS_ONLY',
      deletedAt: null,
      completionPercentage: { gte: 80 },
      AND: [
        { educationDetails: { isNot: null } },
        { careerDetails: { isNot: null } },
        { spiritualDetails: { isNot: null } },
        { familyDetails: { isNot: null } },
      ],
      user: {
        isActive: true,
        isSuspended: false,
        deletedAt: null,
        memberships: { some: { status: 'ACTIVE', expiryDate: { gt: now } } },
      },
      ...(gender ? { gender } : {}),
      ...(Object.keys(dobFilter).length > 0 ? { dateOfBirth: dobFilter } : {}),
      ...(minHeightValue !== null || maxHeightValue !== null
        ? {
            heightCm: {
              ...(minHeightValue !== null ? { gte: minHeightValue } : {}),
              ...(maxHeightValue !== null ? { lte: maxHeightValue } : {}),
            },
          }
        : {}),
      ...(maritalStatus ? { maritalStatus } : {}),
      ...(state ? { state: { contains: state, mode: 'insensitive' } } : {}),
      ...(district ? { district: { contains: district, mode: 'insensitive' } } : {}),
      ...(country ? { country: { contains: country, mode: 'insensitive' } } : {}),
      ...(motherTongue ? { motherTongue: { contains: motherTongue, mode: 'insensitive' } } : {}),
      ...(education
        ? { educationDetails: { highestEducation: { contains: education, mode: 'insensitive' } } }
        : {}),
      ...(professionFilter || income
        ? {
            careerDetails: {
              ...(professionFilter
                ? { profession: { contains: professionFilter, mode: 'insensitive' } }
                : {}),
              ...(income ? { annualIncomeRange: { contains: income, mode: 'insensitive' } } : {}),
            },
          }
        : {}),
      ...(denomination || church || diocese || parish || isBaptized !== undefined
        ? {
            spiritualDetails: {
              ...(denomination ? { denominationName: denomination } : {}),
              ...(church ? { churchName: { contains: church, mode: 'insensitive' } } : {}),
              ...(diocese ? { diocese: { contains: diocese, mode: 'insensitive' } } : {}),
              ...(parish ? { parish: { contains: parish, mode: 'insensitive' } } : {}),
              ...(isBaptized === 'true' || isBaptized === 'false'
                ? { isBaptized: isBaptized === 'true' }
                : {}),
            },
          }
        : {}),
    };

    let orderBy = { createdAt: 'desc' };
    if (sortBy === 'age') orderBy = { dateOfBirth: 'desc' };
    if (sortBy === 'education') orderBy = { educationDetails: { highestEducation: 'asc' } };

    const [items, total, viewerProfile] = await Promise.all([
      prisma.memberProfile.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        select: PUBLIC_CARD_SELECT,
      }),
      prisma.memberProfile.count({ where }),
      prisma.memberProfile.findUnique({
        where: { userId: req.user.id },
        select: { id: true },
      }),
    ]);

    const { myProfileId, map: interestMap } = await getInterestMap(
      req.user.id,
      items.map((item) => item.id),
      viewerProfile?.id
    );

    return res.json({
      success: true,
      data: {
        items: items.map((item) =>
          formatPublicCard(item, interestMap.get(item.id) || null, myProfileId)
        ),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getRecommendations(req, res, next) {
  try {
    const myProfile = await prisma.memberProfile.findUnique({
      where: { userId: req.user.id },
      select: {
        id: true,
        gender: true,
        partnerPreferences: true,
      },
    });

    if (!myProfile) {
      return res.json({ success: true, data: [] });
    }

    const weightsSetting = await prisma.systemSetting.findUnique({
      where: { key: 'matching_weights' },
      select: { value: true },
    });
    const weights = weightsSetting?.value || DEFAULT_MATCHING_WEIGHTS;

    const targetGender = myProfile.gender === 'MALE' ? 'FEMALE' : 'MALE';
    const now = new Date();

    const blockedRows = await prisma.blockedUser.findMany({
      where: {
        OR: [{ blockerUserId: req.user.id }, { blockedUserId: req.user.id }],
      },
      select: { blockerUserId: true, blockedUserId: true },
    });
    const excludedUserIds = [
      req.user.id,
      ...blockedRows.map((block) =>
        block.blockerUserId === req.user.id ? block.blockedUserId : block.blockerUserId
      ),
    ];

    const candidates = await prisma.memberProfile.findMany({
      where: {
        userId: { notIn: excludedUserIds },
        gender: targetGender,
        profileStatus: 'APPROVED',
        visibilityMode: 'MEMBERS_ONLY',
        deletedAt: null,
        completionPercentage: { gte: 80 },
        educationDetails: { isNot: null },
        careerDetails: { isNot: null },
        spiritualDetails: { isNot: null },
        familyDetails: { isNot: null },
        user: {
          isActive: true,
          isSuspended: false,
          deletedAt: null,
          memberships: { some: { status: 'ACTIVE', expiryDate: { gt: now } } },
        },
      },
      take: 40,
      select: PUBLIC_CARD_SELECT,
    });

    const { map: interestMap } = await getInterestMap(
      req.user.id,
      candidates.map((candidate) => candidate.id),
      myProfile.id
    );

    const scored = candidates
      .map((cand) => ({
        ...formatPublicCard(cand, interestMap.get(cand.id) || null, myProfile.id),
        compatibilityScore: computeCompatibilityScore(myProfile, cand, weights),
      }))
      .sort((a, b) => b.compatibilityScore - a.compatibilityScore)
      .slice(0, 12);

    return res.json({
      success: true,
      disclaimer: 'Compatibility scores are rule-based recommendations only, not a guarantee.',
      data: scored,
    });
  } catch (err) {
    return next(err);
  }
}

export async function saveSearchFilter(req, res, next) {
  try {
    const { name, filters } = req.body;
    const saved = await prisma.savedSearch.create({
      data: { userId: req.user.id, name, filters },
    });
    return res.status(201).json({ success: true, data: saved });
  } catch (err) {
    return next(err);
  }
}

export async function getSavedSearches(req, res, next) {
  try {
    const items = await prisma.savedSearch.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({ success: true, data: items });
  } catch (err) {
    return next(err);
  }
}
