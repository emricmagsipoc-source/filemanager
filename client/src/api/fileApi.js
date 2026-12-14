import { apiRequest } from './apiClient';

export const fileApi = {
  getUploadUrl: (data) => apiRequest('/files/upload-url', { method: 'POST', body: data }),
  registerFile: (data) => apiRequest('/files/register', { method: 'POST', body: data }),
  getReplacementUploadUrl: (id, data) =>
    apiRequest(`/files/${id}/content-url`, { method: 'POST', body: data }),
  updateContent: (id, data) =>
    apiRequest(`/files/${id}/content`, { method: 'PATCH', body: data }),
  listFiles: (params = '') => apiRequest(`/files${params ? `?${params}` : ''}`),
  getDownloadUrl: (id) => apiRequest(`/files/${id}/download`),
  renameFile: (id, name) => apiRequest(`/files/${id}/rename`, { method: 'PATCH', body: { name } }),
  moveFile: (id, folderId) => apiRequest(`/files/${id}/move`, { method: 'PATCH', body: { folderId } }),
  toggleStar: (id, starred) =>
    apiRequest(`/files/${id}/star`, { method: 'PATCH', body: { starred } }),
  trashFile: (id) => apiRequest(`/files/${id}`, { method: 'DELETE' }),
};
