// Email OTP helpers for DocuCore.
// Codes are generated and verified locally in the browser. The challenge is kept
// in localStorage and surfaced in the UI so the flow can be exercised offline.

const DEMO_OTP_STORAGE_KEY = 'docucore_email_otp_challenges';

export const OTP_CODE_LENGTH = 6;
export const RESET_CODE_LENGTH = 6;
export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

// Mixed-case letters + numbers, with easily confused characters removed.
const RESET_UPPERCASE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const RESET_LOWERCASE = 'abcdefghijkmnpqrstuvwxyz';
const RESET_DIGITS = '23456789';
const RESET_CODE_ALPHABET = `${RESET_UPPERCASE}${RESET_LOWERCASE}${RESET_DIGITS}`;

export function normalizeOtpEmail(email = '') {
  return String(email || '').trim().toLowerCase();
}

export function normalizeOtpPurpose(purpose = '') {
  const value = String(purpose || '').toLowerCase();
  if (value === 'register') return 'register';
  if (value === 'reset') return 'reset';
  return 'login';
}

export function getOtpCodeLength(purpose = 'login') {
  return normalizeOtpPurpose(purpose) === 'reset' ? RESET_CODE_LENGTH : OTP_CODE_LENGTH;
}

// Reset codes are case-insensitive alphanumeric strings; login/register codes stay digits.
export function normalizeOtpCode(code = '', purpose = 'login') {
  const value = String(code || '');
  if (normalizeOtpPurpose(purpose) === 'reset') {
    return value.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, RESET_CODE_LENGTH);
  }
  return value.replace(/\D/g, '').slice(0, OTP_CODE_LENGTH);
}

function readChallenges() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(DEMO_OTP_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeChallenges(challenges) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEMO_OTP_STORAGE_KEY, JSON.stringify(challenges));
  } catch {
    // Ignore storage quota issues in demo mode
  }
}

function challengeKey(email, purpose) {
  return `${normalizeOtpPurpose(purpose)}::${normalizeOtpEmail(email)}`;
}

// Demo-only deterministic digest so the plain code is never stored in localStorage.
// Live OTP codes are hashed with HMAC-SHA256 on the server.
export function digestOtpCode(email, purpose, code) {
  const input = `${normalizeOtpPurpose(purpose)}|${normalizeOtpEmail(email)}|${normalizeOtpCode(
    code,
    purpose
  )}|docucore-otp-v1`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function randomIndex(length) {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buffer = new Uint32Array(1);
    crypto.getRandomValues(buffer);
    return buffer[0] % length;
  }
  return Math.floor(Math.random() * length);
}

export function generateOtpCode(purpose = 'login') {
  if (normalizeOtpPurpose(purpose) === 'reset') {
    const chars = Array.from(
      { length: RESET_CODE_LENGTH },
      () => RESET_CODE_ALPHABET[randomIndex(RESET_CODE_ALPHABET.length)]
    );
    const code = chars.join('');
    // Guarantee a readable sample that mixes uppercase, lowercase, and digits.
    if (!/[A-Z]/.test(code)) chars[0] = RESET_UPPERCASE[randomIndex(RESET_UPPERCASE.length)];
    if (!/[a-z]/.test(code)) chars[1] = RESET_LOWERCASE[randomIndex(RESET_LOWERCASE.length)];
    if (!/[0-9]/.test(code)) chars[2] = RESET_DIGITS[randomIndex(RESET_DIGITS.length)];
    return chars.join('');
  }

  let value = 0;
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buffer = new Uint32Array(1);
    crypto.getRandomValues(buffer);
    value = buffer[0] % 1000000;
  } else {
    value = Math.floor(Math.random() * 1000000);
  }
  return String(value).padStart(OTP_CODE_LENGTH, '0');
}

export function getDemoOtpCooldownSeconds(email, purpose) {
  const challenge = readChallenges()[challengeKey(email, purpose)];
  if (!challenge?.lastSentAt) return 0;
  const remainingMs = OTP_RESEND_COOLDOWN_MS - (Date.now() - challenge.lastSentAt);
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
}

export function issueDemoOtpCode(email, purpose) {
  const normalizedEmail = normalizeOtpEmail(email);
  const normalizedPurpose = normalizeOtpPurpose(purpose);
  if (!normalizedEmail) {
    const error = new Error('Enter a valid email address to receive a verification code.');
    error.code = 'otp/invalid-email';
    throw error;
  }

  const challenges = readChallenges();
  const key = challengeKey(normalizedEmail, normalizedPurpose);
  const now = Date.now();
  const existing = challenges[key];

  if (existing?.lastSentAt) {
    const waitMs = OTP_RESEND_COOLDOWN_MS - (now - existing.lastSentAt);
    if (waitMs > 0) {
      const error = new Error(`Please wait ${Math.ceil(waitMs / 1000)}s before requesting a new code.`);
      error.code = 'otp/cooldown';
      throw error;
    }
  }

  const code = generateOtpCode(normalizedPurpose);
  challenges[key] = {
    codeHash: digestOtpCode(normalizedEmail, normalizedPurpose, code),
    purpose: normalizedPurpose,
    email: normalizedEmail,
    attempts: 0,
    createdAt: now,
    lastSentAt: now,
    expiresAt: now + OTP_TTL_MS,
  };
  writeChallenges(challenges);

  return {
    demoCode: code,
    expiresIn: Math.round(OTP_TTL_MS / 1000),
    cooldown: Math.round(OTP_RESEND_COOLDOWN_MS / 1000),
    delivery: 'demo',
  };
}

export function verifyDemoOtpCode(email, purpose, code) {
  const normalizedEmail = normalizeOtpEmail(email);
  const normalizedPurpose = normalizeOtpPurpose(purpose);
  const challenges = readChallenges();
  const key = challengeKey(normalizedEmail, normalizedPurpose);
  const challenge = challenges[key];

  if (!challenge) {
    return { ok: false, message: 'No active verification code. Request a new one.' };
  }
  if (Date.now() > challenge.expiresAt) {
    delete challenges[key];
    writeChallenges(challenges);
    return { ok: false, message: 'That verification code has expired. Request a new one.' };
  }
  if ((challenge.attempts || 0) >= OTP_MAX_ATTEMPTS) {
    delete challenges[key];
    writeChallenges(challenges);
    return { ok: false, message: 'Too many incorrect attempts. Request a new verification code.' };
  }

  const entered = normalizeOtpCode(code, normalizedPurpose);
  const expectedLength = getOtpCodeLength(normalizedPurpose);
  if (entered.length !== expectedLength) {
    return {
      ok: false,
      message:
        normalizedPurpose === 'reset'
          ? `Enter the ${RESET_CODE_LENGTH}-character code.`
          : `Enter the ${OTP_CODE_LENGTH}-digit code.`,
    };
  }

  if (digestOtpCode(normalizedEmail, normalizedPurpose, entered) !== challenge.codeHash) {
    challenge.attempts = (challenge.attempts || 0) + 1;
    const remaining = Math.max(0, OTP_MAX_ATTEMPTS - challenge.attempts);
    if (remaining === 0) {
      delete challenges[key];
    } else {
      challenges[key] = challenge;
    }
    writeChallenges(challenges);
    return {
      ok: false,
      message:
        remaining === 0
          ? 'Too many incorrect attempts. Request a new verification code.'
          : `Incorrect verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} left.`,
    };
  }

  delete challenges[key];
  writeChallenges(challenges);
  return { ok: true };
}

export function clearDemoOtpCode(email, purpose) {
  const challenges = readChallenges();
  delete challenges[challengeKey(email, purpose)];
  writeChallenges(challenges);
}

export function formatOtpCodeInput(value = '', purpose = 'login') {
  if (normalizeOtpPurpose(purpose) === 'reset') {
    return String(value || '')
      .replace(/[^a-z0-9]/gi, '')
      .slice(0, RESET_CODE_LENGTH);
  }
  return String(value || '')
    .replace(/\D/g, '')
    .slice(0, OTP_CODE_LENGTH);
}
