/**
 * Server-Side Administrator Authentication & Authorization Middleware
 * Uses HMAC-SHA256 signed session tokens with timing-safe validation
 * and audit-logging for unauthorized access attempts.
 */

import crypto from 'crypto';
import { db } from '../services/db.js';

function getAdminUsername() {
  return process.env.ADMIN_USERNAME || '';
}

function getAdminPassword() {
  return process.env.ADMIN_PASSWORD || '';
}

function getSessionSecret() {
  return process.env.ADMIN_SESSION_SECRET || '';
}

/**
 * Creates a cryptographically signed session token for authenticated admins.
 */
export function createAdminToken(username) {
  const sessionSecret = getSessionSecret();
  if (!sessionSecret) throw new Error('ADMIN_SESSION_SECRET is not configured.');
  const expiresAt = Date.now() + 12 * 60 * 60 * 1000; // 12 hours
  const payload = JSON.stringify({ username, role: 'admin', exp: expiresAt });
  const payloadB64 = Buffer.from(payload).toString('base64url');
  const signature = crypto
    .createHmac('sha256', sessionSecret)
    .update(payloadB64)
    .digest('base64url');

  return `${payloadB64}.${signature}`;
}

/**
 * Validates a signed session token.
 */
export function verifyAdminToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadB64, signature] = parts;
  const sessionSecret = getSessionSecret();
  if (!sessionSecret) return null;
  const expectedSignature = crypto
    .createHmac('sha256', sessionSecret)
    .update(payloadB64)
    .digest('base64url');

  const sigBuffer = Buffer.from(signature);
  const expBuffer = Buffer.from(expectedSignature);

  if (sigBuffer.length !== expBuffer.length || !crypto.timingSafeEqual(sigBuffer, expBuffer)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8'));
    if (Date.now() > payload.exp) {
      return null; // Expired
    }
    return payload;
  } catch {
    return null;
  }
}

/**
 * Validates username and password credentials against configured admin secrets.
 */
export function validateAdminLogin(username, password) {
  const adminUsername = getAdminUsername();
  const adminPassword = getAdminPassword();
  const sessionSecret = getSessionSecret();
  if (!username || !password || !adminUsername || !adminPassword || !sessionSecret) return false;

  const userMatch = username === adminUsername;
  const passMatch = password === adminPassword;

  return userMatch && passMatch;
}

/**
 * Express middleware protecting privileged release routes.
 */
export function requireAdmin(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    db.createAuditLog({
      action: 'UNAUTHORIZED_ACCESS_ATTEMPT',
      adminUser: 'anonymous',
      details: { path: req.originalUrl, reason: 'Missing or malformed Authorization header' },
      ip: req.ip || req.connection?.remoteAddress,
    });
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Authentication token required to access administrative release operations.',
    });
  }

  const token = authHeader.substring(7);
  const session = verifyAdminToken(token);

  if (!session) {
    db.createAuditLog({
      action: 'INVALID_TOKEN_ATTEMPT',
      adminUser: 'anonymous',
      details: { path: req.originalUrl, reason: 'Expired or tampered token' },
      ip: req.ip || req.connection?.remoteAddress,
    });
    return res.status(403).json({
      error: 'Forbidden',
      message: 'Invalid or expired administrator session. Please log in again.',
    });
  }

  req.adminUser = session.username;
  next();
}
