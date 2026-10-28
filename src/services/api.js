import axios from 'axios';
import { notifySessionExpired } from './session.js';

export const api = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1', timeout: 15000 });
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('placement_access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (config.url?.startsWith('/auth/')) config.timeout = 45000;
  return config;
});
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.startsWith('/auth/')) {
      notifySessionExpired();
    }
    return Promise.reject(error);
  },
);
