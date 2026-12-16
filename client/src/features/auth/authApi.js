import { apiRequest } from '../../lib/apiClient.js';

export async function fetchCurrentUser() {
  const res = await apiRequest('/auth/me');
  return res.data.user;
}

export async function registerAccount(payload) {
  const res = await apiRequest('/auth/register', {
    method: 'POST',
    body: payload,
  });
  return res.data.user;
}

export async function loginAccount(payload) {
  const res = await apiRequest('/auth/login', {
    method: 'POST',
    body: payload,
  });
  return res.data.user;
}

export async function logoutAccount() {
  await apiRequest('/auth/logout', {
    method: 'POST',
    body: {},
  });
}
