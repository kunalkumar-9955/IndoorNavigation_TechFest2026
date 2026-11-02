/**
 * Client-Side Admin Service for Release Management
 * Communicates with the authenticated server-side release management API.
 */

import { getApiBaseUrl } from './updateService';

const TOKEN_KEY = 'indoor_nav_admin_token';
const USER_KEY = 'indoor_nav_admin_user';

export const adminService = {
  getBaseUrl() {
    return getApiBaseUrl();
  },
  getAuthToken() {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(TOKEN_KEY);
  },

  getCurrentUser() {
    if (typeof localStorage === 'undefined') return null;
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  isAuthenticated() {
    return Boolean(this.getAuthToken());
  },

  logout() {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }
  },

  async login(username, password) {
    const res = await fetch(`${this.getBaseUrl()}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Login failed.');
    }

    if (typeof localStorage !== 'undefined' && data.token) {
      localStorage.setItem(TOKEN_KEY, data.token);
      localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    }
    return data;
  },

  async getStatus() {
    const token = this.getAuthToken();
    const res = await fetch(`${this.getBaseUrl()}/api/admin/status`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) this.logout();
      throw new Error(`Failed to fetch status: ${res.statusText}`);
    }
    return res.json();
  },

  async getReleases() {
    const token = this.getAuthToken();
    const res = await fetch(`${this.getBaseUrl()}/api/admin/releases`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) this.logout();
      throw new Error(`Failed to fetch releases: ${res.statusText}`);
    }
    return res.json();
  },

  async uploadRelease(formData) {
    const token = this.getAuthToken();
    const res = await fetch(`${this.getBaseUrl()}/api/admin/releases/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || (data.errors ? data.errors.join(', ') : 'Upload failed.'));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('app-release-published', { detail: data }));
    }
    return data;
  },

  async publishRelease(id) {
    const token = this.getAuthToken();
    const res = await fetch(`${this.getBaseUrl()}/api/admin/releases/${id}/publish`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Publishing failed.');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('app-release-published', { detail: data }));
    }
    return data;
  },

  async rollbackRelease(id, reason) {
    const token = this.getAuthToken();
    const res = await fetch(`${this.getBaseUrl()}/api/admin/releases/${id}/rollback`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ reason }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Rollback failed.');
    return data;
  },

  async getAuditLogs() {
    const token = this.getAuthToken();
    const res = await fetch(`${this.getBaseUrl()}/api/admin/audit-logs`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`Failed to fetch audit logs: ${res.statusText}`);
    return res.json();
  },
};
