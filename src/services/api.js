import axios from 'axios';

export const api = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1', timeout: 15000 });
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('placement_access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (config.url?.startsWith('/auth/')) config.timeout = 45000;
  return config;
});
