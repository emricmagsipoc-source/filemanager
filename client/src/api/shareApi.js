import { apiRequest } from './apiClient';

export const shareApi = {
  createShareLink: (payload) => apiRequest('/share', { method: 'POST', body: payload }),
  listMyShareLinks: () => apiRequest('/share'),
  accessSharedItem: (token) =>
    apiRequest(`/share/public/${token}`, { authRequired: false }),
  revokeShareLink: (id) => apiRequest(`/share/${id}`, { method: 'DELETE' }),
};
