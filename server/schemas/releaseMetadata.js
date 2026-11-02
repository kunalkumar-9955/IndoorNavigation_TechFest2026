/**
 * Release Metadata Schema and Validation
 * Defines and validates the contract for Android APK releases.
 */

export const RELEASE_CHANNELS = ['stable', 'beta', 'nightly'];
export const RELEASE_STATUSES = ['published', 'draft', 'archived', 'rolled_back'];

export function validateReleaseMetadata(data) {
  const errors = [];

  if (!data.applicationId || typeof data.applicationId !== 'string') {
    errors.push('applicationId is required and must be a string.');
  }

  if (!data.versionName || typeof data.versionName !== 'string' || !/^\d+\.\d+(\.\d+)?(-[a-zA-Z0-9.]+)?$/.test(data.versionName)) {
    errors.push('versionName must follow semantic versioning (e.g., 1.0.0).');
  }

  const vCode = Number(data.versionCode);
  if (!Number.isInteger(vCode) || vCode < 1) {
    errors.push('versionCode must be a positive integer.');
  }

  if (!data.releaseChannel || !RELEASE_CHANNELS.includes(data.releaseChannel)) {
    errors.push(`releaseChannel must be one of: ${RELEASE_CHANNELS.join(', ')}.`);
  }

  const minVCode = data.minSupportedVersionCode !== undefined ? Number(data.minSupportedVersionCode) : 1;
  if (!Number.isInteger(minVCode) || minVCode < 1) {
    errors.push('minSupportedVersionCode must be a positive integer.');
  } else if (vCode && minVCode > vCode) {
    errors.push('minSupportedVersionCode cannot be greater than versionCode.');
  }

  if (typeof data.isMandatory !== 'boolean') {
    // Coerce string 'true'/'false' if submitted via multipart form
    data.isMandatory = String(data.isMandatory) === 'true';
  }

  if (!data.changelog || (typeof data.changelog !== 'string' && !Array.isArray(data.changelog))) {
    errors.push('changelog is required and must be a string or array of changes.');
  }

  if (data.sha256 && !/^[a-f0-9]{64}$/i.test(data.sha256)) {
    errors.push('sha256 must be a 64-character hexadecimal checksum.');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}
