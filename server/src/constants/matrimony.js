export const DENOMINATIONS = [
  'CSI',
  'CNI',
  'Catholic',
  'Pentecostal',
  'Baptist',
  'Methodist',
  'Lutheran',
  'Orthodox',
  'Marthoma',
  'Assemblies of God',
  'Church of God',
  'Evangelical',
  'Other',
];

export const MINISTRY_INVOLVEMENTS = [
  'Worship',
  'Choir',
  'Sunday School',
  'Youth Ministry',
  'Evangelism',
  'Prayer Ministry',
  'Other',
];

export const MARITAL_STATUSES = [
  'NEVER_MARRIED',
  'DIVORCED',
  'WIDOWED',
  'OTHER',
];

export const EMPLOYMENT_TYPES = [
  'GOVERNMENT',
  'PRIVATE',
  'BUSINESS',
  'SELF_EMPLOYED',
  'MINISTRY',
  'OTHER',
];

export const LEGAL_MIN_MARRIAGE_AGE = {
  FEMALE: 18,
  MALE: 21,
};

export const ANNUAL_MEMBERSHIP = {
  PLAN_NAME: 'Annual Christian Matrimony Plan',
  AMOUNT_INR: 1000,
  DURATION_DAYS: 365,
};

export const DEFAULT_MATCHING_WEIGHTS = {
  age: 20,
  denomination: 25,
  location: 15,
  education: 10,
  maritalStatus: 10,
  otherPreferences: 20,
};
