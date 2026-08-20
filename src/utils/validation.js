const { AppError } = require('../errors');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d\s]).{8,128}$/;

function requireObject(value, message = 'Request body must be a JSON object') {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new AppError(400, message, 'INVALID_BODY');
  }
}

function normalizeEmail(value) {
  if (typeof value !== 'string' || !EMAIL_PATTERN.test(value.trim()) || value.length > 254) {
    throw new AppError(400, 'A valid email is required', 'INVALID_EMAIL');
  }
  return value.trim().toLowerCase();
}

function validatePassword(value) {
  if (typeof value !== 'string' || !PASSWORD_PATTERN.test(value)) {
    throw new AppError(400, 'Password must be 8-128 characters and include uppercase, lowercase, number, and special characters', 'WEAK_PASSWORD');
  }
}

function validatePreferences(value) {
  if (!Array.isArray(value) || value.length === 0 || value.length > 20) {
    throw new AppError(400, 'Preferences must be a non-empty array of up to 20 strings', 'INVALID_PREFERENCES');
  }
  const normalized = value.map((preference) => {
    if (typeof preference !== 'string') {
      throw new AppError(400, 'Every preference must be a string', 'INVALID_PREFERENCES');
    }
    const cleaned = preference.trim().toLowerCase();
    if (!cleaned || cleaned.length > 50) {
      throw new AppError(400, 'Preferences must contain 1-50 characters', 'INVALID_PREFERENCES');
    }
    return cleaned;
  });
  return [...new Set(normalized)];
}

module.exports = { normalizeEmail, requireObject, validatePassword, validatePreferences };
