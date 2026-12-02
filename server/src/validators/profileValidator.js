import { z } from 'zod';
import { validateLegalMarriageAge } from '../utils/age.js';

export const basicDetailsSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    displayName: z.string().trim().min(2).max(80).optional(),
    gender: z.enum(['FEMALE', 'MALE']),
    dateOfBirth: z.string().refine((val) => !Number.isNaN(Date.parse(val)), 'Valid date of birth is required'),
    heightCm: z.coerce.number().int().min(120).max(230),
    weightKg: z.coerce.number().int().min(30).max(200).optional().nullable(),
    maritalStatus: z.enum(['NEVER_MARRIED', 'DIVORCED', 'WIDOWED', 'OTHER']),
    motherTongue: z.string().trim().min(2).max(60),
    nativePlace: z.string().trim().min(2).max(100),
    currentLocation: z.string().trim().min(2).max(100),
    district: z.string().trim().min(2).max(80),
    state: z.string().trim().min(2).max(80),
    country: z.string().trim().min(2).max(80).default('India'),
    nationality: z.string().trim().min(2).max(80).default('Indian'),
    physicalDisability: z.string().trim().max(250).optional().nullable(),
    aboutMe: z.string().trim().min(20, 'Please write at least 20 characters about yourself').max(2000),
  })
  .superRefine((data, ctx) => {
    const check = validateLegalMarriageAge(data.gender, data.dateOfBirth);
    if (!check.valid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: check.message,
        path: ['dateOfBirth'],
      });
    }
  });

export const educationCareerSchema = z.object({
  highestEducation: z.string().trim().min(2).max(100),
  degree: z.string().trim().min(2).max(120),
  collegeUniversity: z.string().trim().min(2).max(180),
  profession: z.string().trim().min(2).max(120),
  companyName: z.string().trim().max(150).optional().nullable(),
  workingLocation: z.string().trim().min(2).max(120),
  annualIncomeRange: z.string().trim().min(2).max(80),
  employmentType: z.enum(['GOVERNMENT', 'PRIVATE', 'BUSINESS', 'SELF_EMPLOYED', 'MINISTRY', 'OTHER']),
});

export const spiritualDetailsSchema = z.object({
  denominationName: z.string().trim().min(2).max(80),
  churchName: z.string().trim().min(2).max(150),
  churchLocation: z.string().trim().min(2).max(150),
  diocese: z.string().trim().max(120).optional().nullable(),
  parish: z.string().trim().max(120).optional().nullable(),
  pastorName: z.string().trim().max(120).optional().nullable(),
  pastorContactPrivate: z.string().trim().max(30).optional().nullable(),
  isBaptized: z.boolean(),
  baptismDate: z.string().optional().nullable(),
  baptismChurch: z.string().trim().max(150).optional().nullable(),
  baptismType: z.string().trim().max(80).optional().nullable(),
  salvationExperience: z.string().trim().max(1000).optional().nullable(),
  faithTestimony: z.string().trim().max(1500).optional().nullable(),
  churchAttendance: z.enum(['REGULAR', 'OCCASIONALLY', 'OTHER']),
  ministryInvolvement: z.array(z.string()).default([]),
  willingForPrayer: z.boolean().default(true),
  spiritualConsent: z.boolean().refine((v) => v === true, {
    message: 'Explicit consent is required to store spiritual details',
  }),
});

export const familyDetailsSchema = z.object({
  fatherName: z.string().trim().min(2).max(120),
  fatherOccupation: z.string().trim().max(120).optional().nullable(),
  fatherAlive: z.boolean().default(true),
  motherName: z.string().trim().min(2).max(120),
  motherOccupation: z.string().trim().max(120).optional().nullable(),
  motherAlive: z.boolean().default(true),
  familyType: z.enum(['NUCLEAR', 'JOINT']),
  siblingsCount: z.coerce.number().int().min(0).max(20).default(0),
  brothersCount: z.coerce.number().int().min(0).max(20).default(0),
  sistersCount: z.coerce.number().int().min(0).max(20).default(0),
  marriedSiblings: z.coerce.number().int().min(0).max(20).default(0),
  familyNativePlace: z.string().trim().min(2).max(120),
  familyDenomination: z.string().trim().min(2).max(80),
  familyChurch: z.string().trim().min(2).max(150),
  familyPastor: z.string().trim().max(120).optional().nullable(),
  familyBackground: z.string().trim().max(1000).optional().nullable(),
  familyExpectations: z.string().trim().max(1000).optional().nullable(),
});

export const partnerPreferencesSchema = z.object({
  minAge: z.coerce.number().int().min(18).max(80).default(21),
  maxAge: z.coerce.number().int().min(18).max(80).default(35),
  minHeightCm: z.coerce.number().int().min(120).max(220).default(145),
  maxHeightCm: z.coerce.number().int().min(120).max(220).default(195),
  preferredDenominations: z.array(z.string()).default([]),
  preferredMaritalStatus: z.array(z.string()).default(['NEVER_MARRIED']),
  preferredEducation: z.array(z.string()).default([]),
  preferredProfession: z.array(z.string()).default([]),
  preferredDistricts: z.array(z.string()).default([]),
  preferredStates: z.array(z.string()).default([]),
  preferredCountries: z.array(z.string()).default(['India']),
  preferredFamilyBg: z.string().trim().max(500).optional().nullable(),
  preferredSpiritual: z.string().trim().max(500).optional().nullable(),
  otherExpectations: z.string().trim().max(1000).optional().nullable(),
});

export const submitProfileSchema = z.object({
  confirmAccuracy: z.literal(true, { errorMap: () => ({ message: 'Please confirm accuracy of information' }) }),
  confirmConsent: z.literal(true, { errorMap: () => ({ message: 'Please confirm consent to submit details and photos' }) }),
  confirmPrivacyTerms: z.literal(true, { errorMap: () => ({ message: 'Please accept privacy policy and terms' }) }),
  confirmNoGuarantee: z.literal(true, { errorMap: () => ({ message: 'Please acknowledge platform disclaimer' }) }),
});
