import { apiRequest } from './apiClient';

export const trashApi = {
  restore: (type, id) => apiRequest(`/trash/restore/${type}/${id}`, { method: 'POST' }),
  deleteForever: (type, id) => apiRequest(`/trash/${type}/${id}`, { method: 'DELETE' }),
  empty: () => apiRequest('/trash/empty', { method: 'DELETE' }),
};
