import { apiRequest } from './apiClient';

export const folderApi = {
  createFolder: (name, parentId = null) =>
    apiRequest('/folders', { method: 'POST', body: { name, parentId } }),
  listFolders: () => apiRequest('/folders'),
  getContents: (id = 'root') => apiRequest(`/folders/${id || 'root'}/contents`),
  renameFolder: (id, name) =>
    apiRequest(`/folders/${id}/rename`, { method: 'PATCH', body: { name } }),
  moveFolder: (id, parentId) =>
    apiRequest(`/folders/${id}/move`, { method: 'PATCH', body: { parentId } }),
  toggleStar: (id, starred) =>
    apiRequest(`/folders/${id}/star`, { method: 'PATCH', body: { starred } }),
  trashFolder: (id) => apiRequest(`/folders/${id}`, { method: 'DELETE' }),
};
