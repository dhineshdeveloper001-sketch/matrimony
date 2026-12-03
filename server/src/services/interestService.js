import prisma from '../config/prisma.js';

export const INTEREST_RETRY_COOLDOWN_DAYS = 30;

export const ACTIVE_INTEREST_STATUSES = ['PENDING', 'ACCEPTED'];

/**
 * Find the single interest row for a pair of profiles, regardless of who sent it.
 * The database still stores sender/receiver explicitly, but business rules only
 * allow one live relationship between two members.
 */
export async function findInterestBetween(profileIdA, profileIdB) {
  if (!profileIdA || !profileIdB) return null;
  return prisma.interest.findFirst({
    where: {
      OR: [
        { senderProfileId: profileIdA, receiverProfileId: profileIdB },
        { senderProfileId: profileIdB, receiverProfileId: profileIdA },
      ],
    },
    orderBy: { createdAt: 'desc' },
  });
}

export function isAcceptedConnection(interest) {
  return Boolean(interest && interest.status === 'ACCEPTED');
}

export function getRetryAvailableAt(interest) {
  if (!interest) return null;
  const reference = interest.respondedAt || interest.updatedAt || interest.createdAt;
  if (!reference) return null;
  return new Date(
    new Date(reference).getTime() + INTEREST_RETRY_COOLDOWN_DAYS * 24 * 60 * 60 * 1000
  );
}

export function buildInterestState(interest, viewerProfileId) {
  if (!interest) {
    return {
      interestId: null,
      status: null,
      direction: null,
      canSendInterest: true,
      canCancel: false,
      canRespond: false,
      isConnected: false,
      retryAvailableAt: null,
    };
  }

  const direction = interest.senderProfileId === viewerProfileId ? 'SENT' : 'RECEIVED';
  const isPending = interest.status === 'PENDING';
  const isConnected = interest.status === 'ACCEPTED';
  const retryAvailableAt = ['REJECTED', 'CANCELLED', 'IGNORED', 'WITHDRAWN'].includes(
    interest.status
  )
    ? getRetryAvailableAt(interest)
    : null;
  const retryBlocked = Boolean(retryAvailableAt && retryAvailableAt > new Date());

  return {
    interestId: interest.id,
    status: interest.status,
    direction,
    canSendInterest: !isPending && !isConnected && !retryBlocked,
    canCancel: direction === 'SENT' && isPending,
    canRespond: direction === 'RECEIVED' && isPending,
    isConnected,
    retryAvailableAt,
  };
}

export function formatInterestProfile(profile) {
  const primaryPhoto = profile.photos?.[0] || null;
  return {
    id: profile.id,
    matrimonyId: profile.matrimonyId,
    displayName: profile.displayName,
    age: profile.age,
    education:
      profile.educationDetails?.highestEducation ||
      profile.educationDetails?.degree ||
      '-',
    profession: profile.careerDetails?.profession || '-',
    currentLocation: profile.currentLocation || null,
    district: profile.district,
    state: profile.state,
    country: profile.country,
    aboutMe: profile.aboutMe ? profile.aboutMe.slice(0, 180) : null,
    denomination: profile.spiritualDetails?.denominationName || '-',
    churchName: profile.spiritualDetails?.churchName || '-',
    photoUrl: primaryPhoto?.url || null,
    isPastorVerified: Boolean(profile.isPastorVerified),
    isIdVerified: Boolean(profile.isIdVerified),
    isChurchVerified: Boolean(profile.isChurchVerified),
  };
}
