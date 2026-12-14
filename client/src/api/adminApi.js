import { apiRequest } from './apiClient';

export const adminApi = {
  getOverview: () => apiRequest('/admin/overview'),
  listUsers: () => apiRequest('/admin/users'),
  deleteUser: (uid) => apiRequest(`/admin/users/${uid}`, { method: 'DELETE' }),
  updateUserAccess: (uid, payload) =>
    apiRequest(`/admin/users/${uid}`, { method: 'PATCH', body: payload }),
  listFiles: () => apiRequest('/admin/files'),
  getFileDownloadUrl: (id) => apiRequest(`/admin/files/${id}/download`),
  listShares: () => apiRequest('/admin/shares'),
  revokeShare: (id) => apiRequest(`/admin/shares/${id}`, { method: 'DELETE' }),
  getActivity: () => apiRequest('/admin/activity'),
  recalculateQuotas: () => apiRequest('/admin/recalculate-quotas', { method: 'POST' }),
  listVaultJoins: () => apiRequest('/admin/vault-joins'),
  deleteVaultJoin: (id) => apiRequest(`/admin/vault-joins/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  listAdminRequests: () => apiRequest('/admin/requests'),
  updateAdminRequest: (id, payload) => apiRequest(`/admin/requests/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  listDeviceSessions: () => apiRequest('/admin/devices'),
  updateDeviceSession: (id, payload) => apiRequest(`/admin/devices/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  deleteDeviceSession: (id) => apiRequest(`/admin/devices/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
