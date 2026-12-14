// Browser-local records support demo mode; signed-in account data uses MongoDB.
import { adminApi } from '../api/adminApi';
import { apiRequest, getAccessToken } from '../api/apiClient';

const LOCAL_USERS_KEY = 'docucore_directory_users';
const LOCAL_JOINS_KEY = 'docucore_vault_joins';
const LOCAL_ADMIN_REQUESTS_KEY = 'docucore_admin_requests';
const LOCAL_DEVICE_SESSIONS_KEY = 'docucore_device_sessions';
const LOCAL_USER_ID_SEQUENCE_KEY = 'docucore_user_id_sequence';

const ADMIN_DOC_ID = 'DOC-00000';
const FIRST_USER_DOC_ID = 'DOC-00001';
const USER_DOC_ID_PAD = 5;

export const RESERVED_ADMIN_DOC_ID = ADMIN_DOC_ID;
export const RESERVED_DEMO_USER_DOC_ID = FIRST_USER_DOC_ID;

export function formatUserDocId(sequence) {
  const value = Math.max(0, Math.floor(Number(sequence) || 0));
  return `DOC-${String(value).padStart(USER_DOC_ID_PAD, '0')}`;
}

export function parseUserDocId(value = '') {
  const match = /(?:DOC[-\s]?)?(\d{1,6})/i.exec(String(value || '').trim());
  if (!match) return null;
  return Number(match[1]);
}

export function normalizeUserDocId(value = '') {
  const parsed = parseUserDocId(value);
  return parsed === null ? '' : formatUserDocId(parsed);
}

function readLocalList(key) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeLocalList(key, list) {
  try {
    window.localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // Ignore storage quota issues
  }
}

function readLocalIdSequence() {
  try {
    const raw = window.localStorage.getItem(LOCAL_USER_ID_SEQUENCE_KEY);
    const parsed = Number.parseInt(raw || '0', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeLocalIdSequence(value) {
  try {
    window.localStorage.setItem(LOCAL_USER_ID_SEQUENCE_KEY, String(value));
  } catch {
    // Ignore storage quota issues
  }
}

function highestLocalDocNumber() {
  return getLocalUsers().reduce((max, u) => {
    const parsed = parseUserDocId(u?.docId);
    return parsed === null ? max : Math.max(max, parsed);
  }, 0);
}

// Local Demo Mode: DOC-00000 is the Admin and DOC-00001 is the built-in demo user,
// so newly registered accounts continue from DOC-00002 onward.
function allocateLocalUserDocId() {
  const next = Math.max(readLocalIdSequence(), highestLocalDocNumber(), 1) + 1;
  writeLocalIdSequence(next);
  return formatUserDocId(next);
}

export function upsertLocalUser(userObj) {
  if (!userObj || !userObj.uid) return;
  const list = readLocalList(LOCAL_USERS_KEY);
  const idx = list.findIndex(
    (u) => u.uid === userObj.uid || (u.email && u.email === userObj.email)
  );
  const existing = idx >= 0 ? list[idx] : null;
  const docId =
    normalizeUserDocId(userObj.docId) ||
    normalizeUserDocId(existing?.docId) ||
    allocateLocalUserDocId();
  const merged = { ...(existing || {}), ...userObj, docId };

  const assignedNumber = parseUserDocId(docId);
  if (assignedNumber !== null && assignedNumber > readLocalIdSequence()) {
    writeLocalIdSequence(assignedNumber);
  }

  if (idx >= 0) {
    list[idx] = merged;
  } else {
    list.push(merged);
  }
  writeLocalList(LOCAL_USERS_KEY, list);
  return merged;
}

export function getLocalUsers() {
  return readLocalList(LOCAL_USERS_KEY);
}

export function findLocalUserByEmail(email = '') {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail) return null;
  return (
    getLocalUsers().find(
      (u) => String(u.email || '').trim().toLowerCase() === normalizedEmail
    ) || null
  );
}

export function findLocalUserByDocId(docId = '') {
  const normalized = normalizeUserDocId(docId);
  if (!normalized) return null;
  return getLocalUsers().find((u) => normalizeUserDocId(u.docId) === normalized) || null;
}

export async function findUserByDocId(docId = '') {
  if (getAccessToken()) {
    const normalized = normalizeUserDocId(docId);
    if (!normalized) return null;
    try {
      const result = await apiRequest(`/users/directory/${encodeURIComponent(normalized)}`);
      return result.data?.user || null;
    } catch {
      return null;
    }
  }
  return findLocalUserByDocId(docId);
}

export function createLocalUserAccount({
  name = '',
  email = '',
  passwordHash = '',
  passwordSalt = '',
  role = 'user',
  storageQuota = 10 * 1024 * 1024 * 1024,
  docId = '',
} = {}) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail) {
    throw new Error('A valid email address is required.');
  }
  if (findLocalUserByEmail(normalizedEmail)) {
    const error = new Error('An account with this email already exists. Try signing in instead.');
    error.code = 'auth/email-already-in-use';
    throw error;
  }

  const now = Date.now();
  const uid = `local-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const profile = {
    id: uid,
    uid,
    docId:
      normalizeUserDocId(docId) ||
      (role === 'admin' ? ADMIN_DOC_ID : allocateLocalUserDocId()),
    name: String(name || '').trim() || normalizedEmail.split('@')[0],
    email: normalizedEmail,
    photoURL: '',
    role: role === 'admin' ? 'admin' : 'user',
    storageQuota: Number(storageQuota) || 10 * 1024 * 1024 * 1024,
    storageUsed: 0,
    emailVerified: true,
    ...(passwordHash ? { passwordHash: String(passwordHash) } : {}),
    ...(passwordSalt ? { passwordSalt: String(passwordSalt) } : {}),
    createdAt: now,
    updatedAt: now,
  };

  upsertLocalUser(profile);
  return profile;
}

export function getLocalJoins() {
  return readLocalList(LOCAL_JOINS_KEY);
}

export function saveLocalJoin(joinObj) {
  const list = readLocalList(LOCAL_JOINS_KEY);
  const idx = list.findIndex((j) => j.id === joinObj.id);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...joinObj };
  } else {
    list.push(joinObj);
  }
  writeLocalList(LOCAL_JOINS_KEY, list);
}

export function removeLocalJoin(joinId) {
  const list = readLocalList(LOCAL_JOINS_KEY).filter((j) => j.id !== joinId);
  writeLocalList(LOCAL_JOINS_KEY, list);
}

export function getConfiguredAdminEmails() {
  const raw = process.env.REACT_APP_ADMIN_EMAILS || '';
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function getConfiguredAdminUids() {
  const raw = process.env.REACT_APP_ADMIN_UIDS || '';
  return raw
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
}

export function isAllowlistedAdminUid(uid = '') {
  if (!uid) return false;
  return getConfiguredAdminUids().includes(String(uid).trim());
}

export function isAllowlistedAdminEmail(email = '') {
  const list = getConfiguredAdminEmails();
  if (list.length === 0) return false;
  return list.includes(String(email).trim().toLowerCase());
}

export async function fetchUsersDirectoryWithStatus() {
  if (getAccessToken()) {
    try {
      const result = await adminApi.listUsers();
      const users = result.data?.users || [];
      return { users, cloudConnected: true, cloudCount: users.length, error: null };
    } catch (err) {
      return {
        users: [],
        cloudConnected: false,
        cloudCount: 0,
        error: err?.message || 'MongoDB API unavailable',
      };
    }
  }
  const users = getLocalUsers();
  return { users, cloudConnected: false, cloudCount: 0, error: null };
}

export async function fetchAllUsersForAdmin() {
  return (await fetchUsersDirectoryWithStatus()).users;
}

export async function updateUserByAdmin(uid, updates) {
  if (getAccessToken()) {
    const payload = { ...updates };
    if (payload.managedPassword !== undefined) {
      payload.newPassword = payload.managedPassword;
      delete payload.managedPassword;
    }
    await adminApi.updateUserAccess(uid, payload);
    return;
  }
  const list = getLocalUsers().map((u) =>
    u.uid === uid || u.id === uid ? { ...u, ...updates, updatedAt: Date.now() } : u
  );
  writeLocalList(LOCAL_USERS_KEY, list);
}

export async function deleteUserByAdmin(uid) {
  if (!uid) return;

  if (getAccessToken()) {
    await adminApi.deleteUser(uid);
    return;
  }

  const remainingUsers = getLocalUsers().filter((u) => u.uid !== uid && u.id !== uid);
  writeLocalList(LOCAL_USERS_KEY, remainingUsers);

  const remainingJoins = getLocalJoins().filter(
    (j) => j.memberUid !== uid && j.ownerUid !== uid
  );
  writeLocalList(LOCAL_JOINS_KEY, remainingJoins);

  const remainingRequests = readLocalList(LOCAL_ADMIN_REQUESTS_KEY).filter(
    (r) => r.userUid !== uid
  );
  writeLocalList(LOCAL_ADMIN_REQUESTS_KEY, remainingRequests);

  const remainingDevices = getLocalDeviceSessions().filter(
    (s) => s.userUid !== uid
  );
  writeLocalList(LOCAL_DEVICE_SESSIONS_KEY, remainingDevices);
}

// Vault joins (a member requests access to another user's vault)
export async function createVaultJoin({ member, owner }) {
  if (getAccessToken()) {
    const result = await apiRequest('/vault-joins', {
      method: 'POST',
      body: { ownerUid: owner.uid },
    });
    return result.data?.join;
  }
  const joinId = `${owner.uid}_${member.uid}`;
  const joinDoc = {
    id: joinId,
    memberUid: member.uid,
    memberEmail: member.email,
    memberName: member.name || member.email,
    ownerUid: owner.uid,
    ownerEmail: owner.email,
    ownerName: owner.name || owner.email,
    status: 'pending',
    permission: 'view_download',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  saveLocalJoin(joinDoc);
  return joinDoc;
}

export async function fetchAllVaultJoins() {
  if (getAccessToken()) {
    const result = await adminApi.listVaultJoins();
    return result.data?.joins || [];
  }
  return getLocalJoins();
}

export async function fetchUserVaultJoins(user) {
  if (!user) return { incomingRequests: [], joinedVaults: [] };

  if (getAccessToken()) {
    const result = await apiRequest('/vault-joins');
    const all = result.data?.joins || [];
    return {
      incomingRequests: all.filter((join) => join.ownerUid === user.uid),
      joinedVaults: all.filter((join) => join.memberUid === user.uid),
    };
  }

  const all = getLocalJoins();
  const email = (user.email || '').toLowerCase();
  const incomingRequests = all.filter(
    (j) => j.ownerUid === user.uid || (email && j.ownerEmail?.toLowerCase() === email)
  );
  const joinedVaults = all.filter(
    (j) => j.memberUid === user.uid || (email && j.memberEmail?.toLowerCase() === email)
  );

  return { incomingRequests, joinedVaults };
}

export async function updateVaultJoinStatus(joinId, status) {
  if (getAccessToken()) {
    await apiRequest(`/vault-joins/${encodeURIComponent(joinId)}/status`, {
      method: 'PATCH',
      body: { status },
    });
    return;
  }
  const existing = getLocalJoins().find((j) => j.id === joinId);
  if (existing) {
    saveLocalJoin({ ...existing, status, updatedAt: Date.now() });
  }
}

export async function deleteVaultJoin(joinId) {
  if (getAccessToken()) {
    await adminApi.deleteVaultJoin(joinId);
    return;
  }
  removeLocalJoin(joinId);
}

// User requests to Admin (join, revoke, quota, support)
function saveLocalAdminRequest(reqObj) {
  const list = readLocalList(LOCAL_ADMIN_REQUESTS_KEY);
  const idx = list.findIndex((r) => r.id === reqObj.id);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...reqObj };
  } else {
    list.unshift(reqObj);
  }
  writeLocalList(LOCAL_ADMIN_REQUESTS_KEY, list);
}

export async function createAdminRequest({ user, requestType, targetEmail = '', message }) {
  if (getAccessToken()) {
    const result = await apiRequest('/admin-requests', {
      method: 'POST',
      body: { requestType, targetEmail, message },
    });
    return result.data?.request;
  }
  const reqId = `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const docData = {
    id: reqId,
    userUid: user.uid,
    userName: user.name || user.email,
    userEmail: (user.email || '').toLowerCase(),
    requestType: String(requestType || 'Vault Access Request'),
    targetEmail: String(targetEmail || '').trim().toLowerCase(),
    message: String(message || '').trim(),
    status: 'pending',
    adminNote: '',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  saveLocalAdminRequest(docData);
  return docData;
}

export async function fetchUserAdminRequests(user) {
  if (!user) return [];
  if (getAccessToken()) {
    const result = await apiRequest('/admin-requests');
    return result.data?.requests || [];
  }
  const local = readLocalList(LOCAL_ADMIN_REQUESTS_KEY);
  const email = (user.email || '').toLowerCase();
  return local
    .filter((r) => r.userUid === user.uid || (email && r.userEmail?.toLowerCase() === email))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export async function fetchAllAdminRequests() {
  if (getAccessToken()) {
    const result = await adminApi.listAdminRequests();
    return result.data?.requests || [];
  }
  return readLocalList(LOCAL_ADMIN_REQUESTS_KEY).sort(
    (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
  );
}

export async function updateAdminRequestStatus(requestId, status, adminNote = '') {
  if (getAccessToken()) {
    await adminApi.updateAdminRequest(requestId, { status, adminNote });
    return;
  }
  const list = readLocalList(LOCAL_ADMIN_REQUESTS_KEY).map((r) =>
    r.id === requestId ? { ...r, status, adminNote, updatedAt: Date.now() } : r
  );
  writeLocalList(LOCAL_ADMIN_REQUESTS_KEY, list);
}

// Device sessions
export function getLocalDeviceSessions() {
  return readLocalList(LOCAL_DEVICE_SESSIONS_KEY);
}

function saveLocalDeviceSession(sessionObj) {
  if (!sessionObj || !sessionObj.deviceId) return;
  const list = readLocalList(LOCAL_DEVICE_SESSIONS_KEY);
  const idx = list.findIndex(
    (s) => s.deviceId === sessionObj.deviceId || s.id === sessionObj.deviceId
  );
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...sessionObj };
  } else {
    list.unshift({ createdAt: Date.now(), ...sessionObj });
  }
  writeLocalList(LOCAL_DEVICE_SESSIONS_KEY, list);
}

function extractDevicesFromUsersList(users = []) {
  const results = [];
  users.forEach((u) => {
    const uid = u.uid || u.id;
    if (
      !uid ||
      u.role === 'admin' ||
      isAllowlistedAdminEmail(u.email) ||
      isAllowlistedAdminUid(uid)
    ) {
      return;
    }
    const deviceMap = u.devices && typeof u.devices === 'object' ? u.devices : {};
    const blockedMap =
      u.blockedDevices && typeof u.blockedDevices === 'object' ? u.blockedDevices : {};
    Object.entries(deviceMap).forEach(([key, dev]) => {
      if (!dev || typeof dev !== 'object') return;
      const deviceId = dev.deviceId || key;
      const isBlocked = Boolean(blockedMap[deviceId] ?? dev.blocked);
      results.push({
        ...dev,
        id: deviceId,
        deviceId,
        userUid: dev.userUid || uid,
        userName: dev.userName || u.name || u.email || 'User',
        userEmail: (dev.userEmail || u.email || '').toLowerCase(),
        blocked: isBlocked,
        isOnline: isBlocked ? false : Boolean(dev.isOnline),
      });
    });
  });
  return results;
}

function mergeDeviceSessionLists(...lists) {
  const merged = new Map();
  lists.forEach((list) => {
    if (!Array.isArray(list)) return;
    list.forEach((item) => {
      const id = item?.deviceId || item?.id;
      if (!id) return;
      const prev = merged.get(id);
      if (!prev) {
        merged.set(id, { ...item, id, deviceId: id });
      } else {
        const prevTs = Number(prev.updatedAt || prev.lastSeenAt || 0);
        const nextTs = Number(item.updatedAt || item.lastSeenAt || 0);
        const newer = nextTs >= prevTs ? { ...prev, ...item } : { ...item, ...prev };
        const blocked = Boolean(prev.blocked || item.blocked);
        if (nextTs >= prevTs && item.blocked === false) {
          newer.blocked = false;
        } else if (prevTs > nextTs && prev.blocked === false) {
          newer.blocked = false;
        } else {
          newer.blocked = blocked;
        }
        if (newer.blocked) newer.isOnline = false;
        merged.set(id, { ...newer, id, deviceId: id });
      }
    });
  });
  return Array.from(merged.values()).sort(
    (a, b) => (b.lastSeenAt || b.updatedAt || 0) - (a.lastSeenAt || a.updatedAt || 0)
  );
}

export async function checkDeviceBlocked(deviceId, userUid = null) {
  if (!deviceId) return { blocked: false, session: null };
  if (getAccessToken()) {
    try {
      const result = await apiRequest(`/users/devices/${encodeURIComponent(deviceId)}`);
      return result.data || { blocked: false, session: null };
    } catch {
      // Login is checked again against MongoDB by the auth endpoint.
    }
  }
  const local = getLocalDeviceSessions().find(
    (s) => s.deviceId === deviceId || s.id === deviceId
  );
  return { blocked: Boolean(local?.blocked), session: local || null };
}

export async function registerOrUpdateDeviceSession(
  user,
  deviceInfo,
  { isOnline = true, recordOpen = false } = {}
) {
  if (!user || !deviceInfo?.deviceId) return { blocked: false, session: null };

  const status = await checkDeviceBlocked(deviceInfo.deviceId, user.uid);
  if (status.blocked) {
    return { blocked: true, session: status.session };
  }

  if (getAccessToken()) {
    const result = await apiRequest(`/users/devices/${encodeURIComponent(deviceInfo.deviceId)}`, {
      method: 'PUT',
      body: { ...deviceInfo, isOnline, recordOpen },
    });
    return { blocked: false, session: result.data?.session || null };
  }

  const now = Date.now();
  const existing = getLocalDeviceSessions().find(
    (s) => s.deviceId === deviceInfo.deviceId || s.id === deviceInfo.deviceId
  );
  const lastOpenedAt =
    recordOpen || !existing?.lastOpenedAt ? now : existing.lastOpenedAt;
  const session = {
    id: deviceInfo.deviceId,
    deviceId: deviceInfo.deviceId,
    userUid: user.uid,
    userName: user.name || user.email || 'User',
    userEmail: (user.email || '').toLowerCase(),
    deviceType: deviceInfo.deviceType || 'Desktop',
    os: deviceInfo.os || 'Unknown OS',
    browser: deviceInfo.browser || 'Browser',
    deviceLabel: deviceInfo.deviceLabel || 'Web Device',
    screen: deviceInfo.screen || '',
    userAgent: deviceInfo.userAgent || '',
    isOnline: Boolean(isOnline),
    blocked: false,
    ...(existing?.customName ? { customName: existing.customName } : {}),
    lastOpenedAt,
    lastClosedAt: existing?.lastClosedAt || null,
    lastSeenAt: now,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  saveLocalDeviceSession(session);
  return { blocked: false, session };
}

export async function markDeviceSessionOffline(deviceId, user = null) {
  if (!deviceId) return;
  if (getAccessToken()) {
    try {
      await apiRequest(`/users/devices/${encodeURIComponent(deviceId)}/offline`, { method: 'PATCH' });
    } catch {
      // The session can expire while the page is closing.
    }
    return;
  }
  const now = Date.now();
  const existing = getLocalDeviceSessions().find(
    (s) => s.deviceId === deviceId || s.id === deviceId
  );
  if (existing) {
    saveLocalDeviceSession({
      ...existing,
      isOnline: false,
      lastClosedAt: now,
      updatedAt: now,
    });
  }
}

export async function fetchAllDeviceSessionsForAdmin(knownUsers = []) {
  if (getAccessToken()) {
    const result = await adminApi.listDeviceSessions();
    const sessions = result.data?.sessions || [];
    if (!knownUsers.length) return sessions;
    const knownUids = new Set(knownUsers.map((user) => user.uid || user.id));
    return sessions.filter((session) => knownUids.has(session.userUid));
  }
  const local = getLocalDeviceSessions();
  const users = knownUsers.length > 0 ? knownUsers : getLocalUsers();
  const userDevices = extractDevicesFromUsersList(users);
  const merged = mergeDeviceSessionLists(local, userDevices);
  merged.forEach((item) => saveLocalDeviceSession(item));
  return merged;
}

export async function setDeviceBlockedByAdmin(deviceId, blocked, userUid = null) {
  if (!deviceId) return;
  if (getAccessToken()) {
    await adminApi.updateDeviceSession(deviceId, { blocked: Boolean(blocked) });
    return;
  }
  const now = Date.now();
  const existing = getLocalDeviceSessions().find(
    (s) => s.deviceId === deviceId || s.id === deviceId
  );
  const resolvedUid = userUid || existing?.userUid || null;
  const patch = {
    id: deviceId,
    deviceId,
    ...(resolvedUid ? { userUid: resolvedUid } : {}),
    blocked: Boolean(blocked),
    ...(blocked ? { isOnline: false, blockedAt: now } : { blockedAt: null }),
    updatedAt: now,
  };
  saveLocalDeviceSession({ ...(existing || {}), ...patch });
}

export async function renameDeviceSessionByAdmin(deviceId, customName, userUid = null) {
  if (!deviceId) return;
  if (getAccessToken()) {
    await adminApi.updateDeviceSession(deviceId, { customName });
    return;
  }
  const trimmed = String(customName || '').trim();
  const now = Date.now();
  const existing = getLocalDeviceSessions().find(
    (s) => s.deviceId === deviceId || s.id === deviceId
  );
  const resolvedUid = userUid || existing?.userUid || null;
  const patch = {
    id: deviceId,
    deviceId,
    ...(resolvedUid ? { userUid: resolvedUid } : {}),
    customName: trimmed,
    updatedAt: now,
  };
  saveLocalDeviceSession({ ...(existing || {}), ...patch });
}

export async function deleteDeviceSessionByAdmin(deviceId, userUid = null) {
  if (!deviceId) return;
  if (getAccessToken()) {
    await adminApi.deleteDeviceSession(deviceId);
    return;
  }
  const list = getLocalDeviceSessions().filter(
    (s) => s.deviceId !== deviceId && s.id !== deviceId
  );
  writeLocalList(LOCAL_DEVICE_SESSIONS_KEY, list);
}
