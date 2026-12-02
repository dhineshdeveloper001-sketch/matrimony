import { LEGAL_MIN_MARRIAGE_AGE } from '../constants/matrimony.js';

export function calculateAge(dateOfBirth, referenceDate = new Date()) {
  const dob = new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) {
    return null;
  }
  let age = referenceDate.getFullYear() - dob.getFullYear();
  const monthDiff = referenceDate.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age;
}

export function validateLegalMarriageAge(gender, dateOfBirth) {
  const age = calculateAge(dateOfBirth);
  if (age === null || age < 0) {
    return { valid: false, age: null, message: 'Invalid date of birth' };
  }
  const minAge = LEGAL_MIN_MARRIAGE_AGE[gender];
  if (!minAge) {
    return { valid: false, age, message: 'Invalid gender specified' };
  }
  if (age < minAge) {
    const label = gender === 'FEMALE' ? 'Bride' : 'Groom';
    return {
      valid: false,
      age,
      message: `${label} must be at least ${minAge} years old as per Indian legal marriage age requirements.`,
    };
  }
  return { valid: true, age };
}
