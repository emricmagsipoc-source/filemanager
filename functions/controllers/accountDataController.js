const crypto = require('node:crypto');
const { db } = require('../config/mongo');
const { usersCollection } = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/responseFormatter');

const joinsCollection = () => db.collection('vaultJoins');
const requestsCollection = () => db.collection('userRequests');
const devicesCollection = () => db.collection('deviceSessions');

const findDirectoryUser = asyncHandler(async (req, res) => {
  const docId = String(req.params.docId || '').trim().toUpperCase();
  const matches = await db.collection('userDirectory').where('docId', '==', docId).limit(1).get();
  const user = matches.docs[0]?.data();
  if (!user) throw new ApiError(404, 'User not found.');
  return sendSuccess(res, { message: 'User found.', data: { user } });
});

const createVaultJoin = asyncHandler(async (req, res) => {
  const ownerUid = String(req.body.ownerUid || '').trim();
  if (!ownerUid) throw new ApiError(400, 'Vault owner is required.');
  if (ownerUid === req.user.uid) throw new ApiError(400, 'You cannot request access to your own vault.');

  const ownerSnap = await usersCollection().doc(ownerUid).get();
  if (!ownerSnap.exists) throw new ApiError(404, 'Vault owner was not found.');
  const owner = ownerSnap.data();
  const joinId = `${ownerUid}_${req.user.uid}`;
  const ref = joinsCollection().doc(joinId);
  const existing = await ref.get();
  if (existing.exists && ['pending', 'approved'].includes(existing.data().status)) {
    throw new ApiError(409, 'A vault access request already exists.');
  }

  const now = Date.now();
  const join = {
    id: joinId,
    memberUid: req.user.uid,
    memberEmail: req.user.email,
    memberName: req.user.name || req.user.email,
    ownerUid,
    ownerEmail: owner.email,
    ownerName: owner.name || owner.email,
    status: 'pending',
    permission: 'view_download',
    createdAt: now,
    updatedAt: now,
  };
  await ref.set(join);
  return sendSuccess(res, { statusCode: 201, message: 'Vault access request sent.', data: { join } });
});

const listUserVaultJoins = asyncHandler(async (req, res) => {
  const [owned, requested] = await Promise.all([
    joinsCollection().where('ownerUid', '==', req.user.uid).get(),
    joinsCollection().where('memberUid', '==', req.user.uid).get(),
  ]);
  const joins = new Map();
  [...owned.docs, ...requested.docs].forEach((doc) => joins.set(doc.id, { id: doc.id, ...doc.data() }));
  return sendSuccess(res, { message: 'Vault requests fetched.', data: { joins: Array.from(joins.values()) } });
});

const listAllVaultJoins = asyncHandler(async (_req, res) => {
  const snap = await joinsCollection().get();
  return sendSuccess(res, {
    message: 'Vault requests fetched.',
    data: { joins: snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })) },
  });
});

const updateVaultJoinStatus = asyncHandler(async (req, res) => {
  const ref = joinsCollection().doc(req.params.id);
  const snap = await ref.get();
  if (!snap.exists) throw new ApiError(404, 'Vault request not found.');
  const join = snap.data();
  if (join.ownerUid !== req.user.uid && req.user.role !== 'admin') {
    throw new ApiError(403, 'Only the vault owner can change this request.');
  }
  const status = String(req.body.status || '');
  if (!['approved', 'rejected'].includes(status)) throw new ApiError(400, 'Status must be approved or rejected.');
  await ref.update({ status, updatedAt: Date.now() });
  return sendSuccess(res, { message: 'Vault request updated.', data: { id: req.params.id, status } });
});

const deleteVaultJoin = asyncHandler(async (req, res) => {
  const ref = joinsCollection().doc(req.params.id);
  const snap = await ref.get();
  if (!snap.exists) throw new ApiError(404, 'Vault request not found.');
  const join = snap.data();
  if (join.ownerUid !== req.user.uid && join.memberUid !== req.user.uid && req.user.role !== 'admin') {
    throw new ApiError(403, 'You cannot remove this vault request.');
  }
  await ref.delete();
  return sendSuccess(res, { message: 'Vault request removed.', data: { id: req.params.id } });
});

const createAdminRequest = asyncHandler(async (req, res) => {
  const message = String(req.body.message || '').trim();
  const requestType = String(req.body.requestType || 'Support').trim().slice(0, 80);
  if (!message || message.length > 2000) throw new ApiError(400, 'Request message must contain 1 to 2000 characters.');
  const now = Date.now();
  const id = crypto.randomUUID();
  const request = {
    id,
    userUid: req.user.uid,
    userName: req.user.name || req.user.email,
    userEmail: String(req.user.email || '').toLowerCase(),
    requestType,
    targetEmail: String(req.body.targetEmail || '').trim().toLowerCase().slice(0, 254),
    message,
    status: 'pending',
    adminNote: '',
    createdAt: now,
    updatedAt: now,
  };
  await requestsCollection().doc(id).set(request);
  return sendSuccess(res, { statusCode: 201, message: 'Request sent to Admin.', data: { request } });
});

const listUserAdminRequests = asyncHandler(async (req, res) => {
  const snap = await requestsCollection().where('userUid', '==', req.user.uid).get();
  const requests = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })).sort((a, b) => b.createdAt - a.createdAt);
  return sendSuccess(res, { message: 'Requests fetched.', data: { requests } });
});

const listAllAdminRequests = asyncHandler(async (_req, res) => {
  const snap = await requestsCollection().orderBy('createdAt', 'desc').get();
  return sendSuccess(res, { message: 'Admin requests fetched.', data: { requests: snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })) } });
});

const updateAdminRequest = asyncHandler(async (req, res) => {
  const ref = requestsCollection().doc(req.params.id);
  const snap = await ref.get();
  if (!snap.exists) throw new ApiError(404, 'Request not found.');
  const status = String(req.body.status || '');
  if (!['pending', 'approved', 'rejected', 'resolved'].includes(status)) {
    throw new ApiError(400, 'Invalid request status.');
  }
  const adminNote = String(req.body.adminNote || '').trim().slice(0, 2000);
  await ref.update({ status, adminNote, updatedAt: Date.now() });
  return sendSuccess(res, { message: 'Request updated.', data: { id: req.params.id, status, adminNote } });
});

const checkDevice = asyncHandler(async (req, res) => {
  const snap = await devicesCollection().doc(req.params.deviceId).get();
  const storedSession = snap.exists ? snap.data() : null;
  const canReadSession = storedSession &&
    (storedSession.userUid === req.user.uid || req.user.role === 'admin');
  return sendSuccess(res, {
    message: 'Device status fetched.',
    data: {
      blocked: Boolean(storedSession?.blocked),
      session: canReadSession ? storedSession : null,
    },
  });
});

const registerDevice = asyncHandler(async (req, res) => {
  const deviceId = String(req.params.deviceId || '').trim();
  if (!deviceId || deviceId.length > 200) throw new ApiError(400, 'Invalid device ID.');
  const ref = devicesCollection().doc(deviceId);
  const existingSnap = await ref.get();
  const existing = existingSnap.exists ? existingSnap.data() : {};
  if (existing.blocked) throw new ApiError(403, 'This device has been blocked by an administrator.');
  const now = Date.now();
  const session = {
    id: deviceId,
    deviceId,
    userUid: req.user.uid,
    userName: req.user.name || req.user.email || 'User',
    userEmail: String(req.user.email || '').toLowerCase(),
    deviceType: String(req.body.deviceType || 'Desktop').slice(0, 80),
    os: String(req.body.os || 'Unknown OS').slice(0, 100),
    browser: String(req.body.browser || 'Browser').slice(0, 100),
    deviceLabel: String(req.body.deviceLabel || 'Web Device').slice(0, 120),
    screen: String(req.body.screen || '').slice(0, 80),
    userAgent: String(req.body.userAgent || '').slice(0, 500),
    isOnline: req.body.isOnline !== false,
    blocked: false,
    ...(existing.customName ? { customName: existing.customName } : {}),
    lastOpenedAt: req.body.recordOpen || !existing.lastOpenedAt ? now : existing.lastOpenedAt,
    lastClosedAt: existing.lastClosedAt || null,
    lastSeenAt: now,
    createdAt: existing.createdAt || now,
    updatedAt: now,
  };
  await ref.set(session);
  return sendSuccess(res, { message: 'Device session updated.', data: { session } });
});

const markDeviceOffline = asyncHandler(async (req, res) => {
  const ref = devicesCollection().doc(req.params.deviceId);
  const snap = await ref.get();
  if (snap.exists && snap.data().userUid === req.user.uid) {
    const now = Date.now();
    await ref.update({ isOnline: false, lastClosedAt: now, updatedAt: now });
  }
  return sendSuccess(res, { message: 'Device session marked offline.' });
});

const listDevices = asyncHandler(async (_req, res) => {
  const snap = await devicesCollection().get();
  const sessions = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })).sort((a, b) => (b.lastSeenAt || 0) - (a.lastSeenAt || 0));
  return sendSuccess(res, { message: 'Device sessions fetched.', data: { sessions } });
});

const updateDevice = asyncHandler(async (req, res) => {
  const ref = devicesCollection().doc(req.params.deviceId);
  const snap = await ref.get();
  if (!snap.exists) throw new ApiError(404, 'Device session not found.');
  const updates = { updatedAt: Date.now() };
  if (req.body.blocked !== undefined) {
    updates.blocked = Boolean(req.body.blocked);
    updates.blockedAt = updates.blocked ? Date.now() : null;
    if (updates.blocked) updates.isOnline = false;
  }
  if (req.body.customName !== undefined) {
    updates.customName = String(req.body.customName || '').trim().slice(0, 120);
  }
  await ref.update(updates);
  return sendSuccess(res, { message: 'Device session updated.', data: { id: req.params.deviceId, ...updates } });
});

const deleteDevice = asyncHandler(async (req, res) => {
  const ref = devicesCollection().doc(req.params.deviceId);
  await ref.delete();
  return sendSuccess(res, { message: 'Device session removed.', data: { id: req.params.deviceId } });
});

module.exports = {
  findDirectoryUser,
  createVaultJoin,
  listUserVaultJoins,
  listAllVaultJoins,
  updateVaultJoinStatus,
  deleteVaultJoin,
  createAdminRequest,
  listUserAdminRequests,
  listAllAdminRequests,
  updateAdminRequest,
  checkDevice,
  registerDevice,
  markDeviceOffline,
  listDevices,
  updateDevice,
  deleteDevice,
};
