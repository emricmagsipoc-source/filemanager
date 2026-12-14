const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const {
  usersCollection,
  buildUserDoc,
  allocateUserDocId,
  syncUserDirectoryEntry,
} = require('../models/User');
const { env } = require('../config/env');
const { db } = require('../config/mongo');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/responseFormatter');
const { logActivity } = require('../services/activityService');
const ApiError = require('../utils/ApiError');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function assertDeviceAllowed(deviceId) {
  const normalizedId = String(deviceId || '').trim();
  if (!normalizedId) return;
  const blocked = await db.collection('deviceSessions')
    .where('deviceId', '==', normalizedId)
    .where('blocked', '==', true)
    .limit(1)
    .get();
  if (!blocked.empty) throw new ApiError(403, 'This device has been blocked by an administrator.');
}

function publicUser(user = {}) {
  const { passwordHash, ...safeUser } = user;
  return safeUser;
}

function signAccessToken(user) {
  if (!env.jwtSecret) throw new ApiError(500, 'Authentication is not configured on this server.');
  return jwt.sign({ uid: user.uid, role: user.role }, env.jwtSecret, { expiresIn: env.tokenExpiresIn });
}

const register = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (name.length < 2 || name.length > 80) throw new ApiError(400, 'Name must be between 2 and 80 characters.');
  if (!EMAIL_PATTERN.test(email)) throw new ApiError(400, 'Enter a valid email address.');
  if (password.length < 6 || password.length > 128) throw new ApiError(400, 'Password must be between 6 and 128 characters.');
  await assertDeviceAllowed(req.body.deviceId);

  const duplicate = await usersCollection().where('email', '==', email).limit(1).get();
  if (!duplicate.empty) throw new ApiError(409, 'An account with this email already exists.');

  const uid = crypto.randomUUID();
  const role = env.adminEmails.includes(email) ? 'admin' : 'user';
  const docId = await allocateUserDocId({ isAdmin: role === 'admin' });
  const profile = {
    ...buildUserDoc({ uid, docId, name, email, role }),
    passwordHash: await bcrypt.hash(password, 12),
  };

  try {
    await usersCollection().doc(uid).set(profile);
  } catch (error) {
    if (error?.code === 11000) throw new ApiError(409, 'An account with this email already exists.');
    throw error;
  }
  await syncUserDirectoryEntry(profile);
  await logActivity({ userId: uid, action: 'register', targetType: 'user', targetId: uid, targetName: email });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Account created.',
    data: { token: signAccessToken(profile), user: publicUser(profile) },
  });
});

const login = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!EMAIL_PATTERN.test(email) || !password) throw new ApiError(400, 'Enter your email and password.');
  const matches = await usersCollection().where('email', '==', email).limit(1).get();
  if (matches.empty) throw new ApiError(401, 'Incorrect email or password.');
  const profile = matches.docs[0].data();
  if (profile.disabled || !profile.passwordHash || !(await bcrypt.compare(password, profile.passwordHash))) {
    throw new ApiError(401, 'Incorrect email or password.');
  }
  await assertDeviceAllowed(req.body.deviceId);

  return sendSuccess(res, {
    message: 'Signed in.',
    data: { token: signAccessToken(profile), user: publicUser(profile) },
  });
});

const ensureProfile = asyncHandler(async (req, res) => {
  const uid = req.user.uid;
  const userRef = usersCollection().doc(uid);
  const snap = await userRef.get();

  let profile;
  if (!snap.exists) {
    const email = String(req.user.email || '').trim().toLowerCase();
    const isAdmin = Boolean(email && env.adminEmails.includes(email));
    const docId = await allocateUserDocId({ isAdmin });
    profile = buildUserDoc({
      uid,
      docId,
      name: req.body.name || req.user.name,
      email: req.user.email,
      photoURL: req.body.photoURL || req.user.photoURL || '',
      role: isAdmin ? 'admin' : 'user',
    });
    await userRef.set(profile);
    await syncUserDirectoryEntry(profile);
    await logActivity({
      userId: uid,
      action: 'register',
      targetType: 'user',
      targetId: uid,
      targetName: profile.email,
    });
  } else {
    profile = snap.data();
    if (!profile.docId) {
      const docId = await allocateUserDocId({ isAdmin: profile.role === 'admin' });
      await userRef.update({ docId, updatedAt: Date.now() });
      profile = { ...profile, docId };
      await syncUserDirectoryEntry(profile);
    }
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: 'User profile ready.',
    data: { user: { id: uid, ...publicUser(profile) } },
  });
});

const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Current user fetched.',
    data: { user: req.user },
  });
});

module.exports = { register, login, ensureProfile, getMe };
