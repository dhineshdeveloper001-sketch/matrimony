import { DEFAULT_MATCHING_WEIGHTS } from '../constants/matrimony.js';
import { calculateAge } from '../utils/age.js';

export function computeCompatibilityScore(seeker, candidate, weights = DEFAULT_MATCHING_WEIGHTS) {
  const prefs = seeker.partnerPreferences || {};
  const candidateAge = calculateAge(candidate.dateOfBirth);

  let score = 0;

  // 1. Age compatibility
  const minAge = prefs.minAge ?? 18;
  const maxAge = prefs.maxAge ?? 60;
  if (candidateAge !== null && candidateAge >= minAge && candidateAge <= maxAge) {
    score += Number(weights.age || 20);
  } else if (candidateAge !== null && Math.abs(candidateAge - (minAge + maxAge) / 2) <= 5) {
    score += Number(weights.age || 20) * 0.5;
  }

  // 2. Denomination preference
  const prefDenoms = prefs.preferredDenominations || [];
  const candDenom = candidate.spiritualDetails?.denominationName;
  if (prefDenoms.length === 0 || (candDenom && prefDenoms.includes(candDenom))) {
    score += Number(weights.denomination || 25);
  }

  // 3. Location compatibility (district / state / country)
  const prefDistricts = prefs.preferredDistricts || [];
  const prefStates = prefs.preferredStates || [];
  const prefCountries = prefs.preferredCountries || [];
  if (
    (prefDistricts.length > 0 && prefDistricts.includes(candidate.district)) ||
    (prefStates.length > 0 && prefStates.includes(candidate.state)) ||
    (prefCountries.length === 0 || prefCountries.includes(candidate.country))
  ) {
    score += Number(weights.location || 15);
  }

  // 4. Education preference
  const prefEdu = prefs.preferredEducation || [];
  const candEdu = candidate.educationDetails?.highestEducation;
  if (prefEdu.length === 0 || (candEdu && prefEdu.some((e) => candEdu.toLowerCase().includes(e.toLowerCase())))) {
    score += Number(weights.education || 10);
  }

  // 5. Marital status preference
  const prefMarital = prefs.preferredMaritalStatus || [];
  if (prefMarital.length === 0 || prefMarital.includes(candidate.maritalStatus)) {
    score += Number(weights.maritalStatus || 10);
  }

  // 6. Other preferences (height, church attendance, baptism)
  let otherScore = 0;
  const minH = prefs.minHeightCm ?? 120;
  const maxH = prefs.maxHeightCm ?? 220;
  if (candidate.heightCm >= minH && candidate.heightCm <= maxH) {
    otherScore += 0.5;
  }
  if (candidate.spiritualDetails?.churchAttendance === 'REGULAR') {
    otherScore += 0.25;
  }
  if (candidate.spiritualDetails?.willingForPrayer) {
    otherScore += 0.25;
  }
  score += Number(weights.otherPreferences || 20) * otherScore;

  return Math.min(100, Math.round(score));
}
