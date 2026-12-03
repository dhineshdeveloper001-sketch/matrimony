import { ValidationError } from './errors.js';

/**
 * Parse a positive integer query parameter, falling back safely when invalid.
 * Useful for pagination where an invalid value should not produce NaN/Prisma errors.
 */
export function parsePositiveInt(value, fallback, max = Number.MAX_SAFE_INTEGER) {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}

/**
 * Parse an optional number query parameter. Throws a 400-style validation error
 * for non-numeric input instead of letting NaN reach Prisma/Date constructors.
 */
export function parseOptionalNumber(value, label) {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new ValidationError(`${label} must be a valid number.`);
  }
  return parsed;
}

/**
 * Parse an optional integer query parameter with inclusive bounds.
 */
export function parseOptionalInt(value, label, { min, max } = {}) {
  const parsed = parseOptionalNumber(value, label);
  if (parsed === null) return null;
  if (!Number.isInteger(parsed)) {
    throw new ValidationError(`${label} must be a whole number.`);
  }
  if (min !== undefined && parsed < min) {
    throw new ValidationError(`${label} must be at least ${min}.`);
  }
  if (max !== undefined && parsed > max) {
    throw new ValidationError(`${label} must be at most ${max}.`);
  }
  return parsed;
}
