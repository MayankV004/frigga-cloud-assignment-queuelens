import { apiRequest } from '../../lib/apiClient.js';

export async function fetchDashboardStats() {
  const res = await apiRequest('/dashboard/stats');
  return res.data;
}
