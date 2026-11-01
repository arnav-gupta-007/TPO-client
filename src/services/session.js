export const SESSION_EXPIRED_EVENT = 'placement:session-expired';

export function sessionExpiryMs() {
  const expiresAt = Number(localStorage.getItem('placement_session_expires_at') || localStorage.getItem('placement_expires_at'));
  return Number.isFinite(expiresAt) && expiresAt > 0 ? expiresAt * 1000 : null;
}

export function accessExpiryMs() {
  const expiresAt = Number(localStorage.getItem('placement_expires_at'));
  return Number.isFinite(expiresAt) && expiresAt > 0 ? expiresAt * 1000 : null;
}

export function hasActiveSession() {
  const token = localStorage.getItem('placement_access_token');
  const expiresAt = sessionExpiryMs();
  if (!token || !expiresAt || expiresAt <= Date.now()) {
    clearSession();
    return false;
  }
  return true;
}

export function clearSession() {
  localStorage.removeItem('placement_access_token');
  localStorage.removeItem('placement_expires_at');
  localStorage.removeItem('placement_session_expires_at');
  localStorage.removeItem('placement_refresh_token');
  localStorage.removeItem('placement_user');
}

export function notifySessionExpired() {
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}
