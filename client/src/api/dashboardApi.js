import { apiRequest } from './apiClient';

export const dashboardApi = {
  getStats: () => apiRequest('/dashboard/stats'),
};
