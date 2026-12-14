import { findLocalUserByDocId, findLocalUserByEmail, upsertLocalUser } from './store';
import { createPasswordSalt, hashLocalPassword } from '../utils/security';

function normalizeEmail(email = '') {
  return String(email || '').trim().toLowerCase();
}

function maskEmail(email = '') {
  const normalized = normalizeEmail(email);
  const [local, domain] = normalized.split('@');
  if (!local || !domain) return normalized;
  const visible = local.slice(0, 2);
  return `${visible}${'*'.repeat(Math.max(1, local.length - visible.length))}@${domain}`;
}

function resolveLocalUserByIdentifier(identifier = '') {
  const raw = String(identifier || '').trim();
  if (!raw) return null;
  if (raw.includes('@')) return findLocalUserByEmail(raw);
  return findLocalUserByDocId(raw);
}

function accountNotFoundError() {
  const error = new Error('No DocuCore account matches that email or DocuCore ID.');
  error.code = 'auth/user-not-found';
  return error;
}

export async function confirmPasswordReset({ identifier, newPassword } = {}) {
  const raw = String(identifier || '').trim();
  const password = String(newPassword || '');
  if (password.length < 6) {
    const error = new Error('Password must be at least 6 characters.');
    error.code = 'auth/weak-password';
    throw error;
  }
  if (!raw) {
    const error = new Error('Enter your email address or DocuCore ID.');
    error.code = 'auth/invalid-identifier';
    throw error;
  }

  const user = resolveLocalUserByIdentifier(raw);
  if (!user?.email) throw accountNotFoundError();
  const salt = createPasswordSalt();
  const updated = upsertLocalUser({
    ...user,
    passwordHash: hashLocalPassword(password, salt),
    passwordSalt: salt,
    managedPassword: '',
    updatedAt: Date.now(),
  });
  return { ok: true, email: user.email, maskedEmail: maskEmail(user.email), user: updated };
}

export { maskEmail };
