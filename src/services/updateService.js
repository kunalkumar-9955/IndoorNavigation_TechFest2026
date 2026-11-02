/**
 * Client-Side Update Checker & APK Verification Service
 * Handles:
 * 1. Version queries against /api/releases/check
 * 2. Cryptographic SHA-256 verification using Web Crypto API
 * 3. Bilingual voice & screen-reader announcements
 * 4. User-authorized Android installation flow & PWA update messaging
 */

import { Capacitor } from '@capacitor/core';

export const CURRENT_CLIENT_VERSION = {
  versionName: '1.0.0',
  versionCode: 1,
  applicationId: 'com.kunal.microsofttechfest2026',
  channel: 'stable',
};

const POSTPONE_KEY_PREFIX = 'postponed_update_v';
const SERVER_URL_KEY = 'api_server_url';
export const DEFAULT_LAN_SERVER = 'http://10.11.107.192:3001';

/**
 * Resolves the active backend API base URL.
 * Order of priority:
 * 1. User/runtime configured URL in localStorage ('api_server_url')
 * 2. window.__API_BASE__
 * 3. import.meta.env.VITE_API_BASE_URL
 * 4. Android native runtime -> Defaults to Developer LAN IP (10.11.107.192:3001)
 * 5. Web browser runtime -> Defaults to http://localhost:3001
 */
export function getApiBaseUrl() {
  if (typeof localStorage !== 'undefined') {
    const custom = localStorage.getItem(SERVER_URL_KEY);
    if (custom && custom.trim()) {
      return custom.trim().replace(/\/+$/, '');
    }
  }
  if (typeof window !== 'undefined' && window.__API_BASE__) {
    return window.__API_BASE__.replace(/\/+$/, '');
  }
  if (import.meta.env?.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL.replace(/\/+$/, '');
  }
  if (typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform()) {
    return DEFAULT_LAN_SERVER;
  }
  return 'http://localhost:3001';
}

export function setApiBaseUrl(url) {
  if (typeof localStorage !== 'undefined') {
    if (url && url.trim()) {
      localStorage.setItem(SERVER_URL_KEY, url.trim().replace(/\/+$/, ''));
    } else {
      localStorage.removeItem(SERVER_URL_KEY);
    }
  }
}

/**
 * Pings the backend /api/health endpoint to test connectivity.
 */
export async function testServerConnection(customUrl = null) {
  const base = (customUrl || getApiBaseUrl()).replace(/\/+$/, '');
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4000);

  try {
    const res = await fetch(`${base}/api/health`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    const data = await res.json();
    return { ok: true, data, base };
  } catch (err) {
    clearTimeout(timeoutId);
    return { ok: false, error: err.message || 'Connection timed out', base };
  }
}

export class UpdateService {
  constructor() {
    this.isChecking = false;
    this.lastCheckTime = 0;
  }

  /**
   * Checks if an update was recently postponed by the user.
   */
  isPostponed(versionCode) {
    if (typeof localStorage === 'undefined') return false;
    const item = localStorage.getItem(`${POSTPONE_KEY_PREFIX}${versionCode}`);
    if (!item) return false;
    const postponedAt = Number(item);
    // Postpone for 12 hours unless it's mandatory
    return Date.now() - postponedAt < 12 * 60 * 60 * 1000;
  }

  /**
   * Records user postponement of an optional update.
   */
  postpone(versionCode) {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`${POSTPONE_KEY_PREFIX}${versionCode}`, String(Date.now()));
    }
  }

  /**
   * Queries the backend for active releases matching current channel and version.
   * Tests primary URL and automatic fallbacks on native Android.
   */
  async checkForUpdates(force = false) {
    if (this.isChecking) return null;

    // Cooldown check (minimum 20s between automated checks unless forced)
    const now = Date.now();
    if (!force && now - this.lastCheckTime < 20 * 1000) {
      return null;
    }

    this.isChecking = true;
    this.lastCheckTime = now;

    const primaryBase = getApiBaseUrl();
    const candidateBases = [primaryBase];

    // On native Android or if primary is not localhost, prepare fallbacks
    if (typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform()) {
      const fallbacks = [DEFAULT_LAN_SERVER, 'http://10.0.2.2:3001', 'http://localhost:3001'];
      for (const fb of fallbacks) {
        if (!candidateBases.includes(fb)) {
          candidateBases.push(fb);
        }
      }
    } else {
      // In browser or mock, if primary fails and is not localhost, fall back to localhost
      if (primaryBase !== 'http://localhost:3001') {
        candidateBases.push('http://localhost:3001');
      }
    }

    let lastError = null;

    for (const base of candidateBases) {
      try {
        const url = `${base}/api/releases/check?versionCode=${CURRENT_CLIENT_VERSION.versionCode}&channel=${CURRENT_CLIENT_VERSION.channel}`;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);

        const res = await fetch(url, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (!res.ok) {
          throw new Error(`Update check server error: ${res.statusText}`);
        }

        const data = await res.json();

        // Remember working server base URL if it differed
        if (typeof localStorage !== 'undefined' && base !== primaryBase && base !== 'http://localhost:3001') {
          localStorage.setItem(SERVER_URL_KEY, base);
        }

        if (!data.updateAvailable || !data.release) {
          return {
            updateAvailable: false,
            currentVersion: CURRENT_CLIENT_VERSION,
          };
        }

        const isPostponed = !data.isMandatory && this.isPostponed(data.release.versionCode);
        const result = {
          updateAvailable: true,
          isMandatory: Boolean(data.isMandatory),
          isPostponed,
          release: data.release,
          currentVersion: CURRENT_CLIENT_VERSION,
        };

        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('app-update-available', { detail: result }));
        }

        return result;
      } catch (err) {
        lastError = err;
      }
    }

    console.warn('Update check warning:', lastError?.message || 'Network error');
    return {
      updateAvailable: false,
      error: lastError?.message || 'Unable to check for updates.',
      currentVersion: CURRENT_CLIENT_VERSION,
    };
  }

  /**
   * Computes SHA-256 hash of an ArrayBuffer using native Web Crypto API.
   * @param {ArrayBuffer} buffer
   * @returns {Promise<string>} 64-char lowercase hex digest
   */
  async calculateSha256(buffer) {
    if (typeof crypto === 'undefined' || !crypto.subtle) {
      throw new Error('Web Crypto API is not supported in this runtime context.');
    }
    const digestBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(digestBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('').toLowerCase();
  }

  /**
   * Downloads APK binary and validates its SHA-256 against release metadata.
   */
  async downloadAndVerifyApk(downloadUrl, expectedSha256, onProgress) {
    if (!downloadUrl) throw new Error('Download URL is required.');
    if (!expectedSha256) throw new Error('Expected SHA-256 checksum is required.');

    const res = await fetch(downloadUrl);
    if (!res.ok) {
      throw new Error(`Failed to download APK: ${res.status} ${res.statusText}`);
    }

    const contentLength = Number(res.headers.get('content-length')) || 0;
    const reader = res.body?.getReader();

    let chunks = [];
    let receivedBytes = 0;

    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        receivedBytes += value.length;
        if (onProgress && contentLength > 0) {
          onProgress(Math.min(100, Math.round((receivedBytes / contentLength) * 100)));
        }
      }
    } else {
      // Fallback
      const blob = await res.blob();
      const buffer = await blob.arrayBuffer();
      chunks = [new Uint8Array(buffer)];
      receivedBytes = buffer.byteLength;
    }

    // Merge chunks into one Uint8Array
    const merged = new Uint8Array(receivedBytes);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }

    // Cryptographic Checksum Verification
    const calculatedHash = await this.calculateSha256(merged.buffer);
    const isValid = calculatedHash === expectedSha256.toLowerCase();

    if (!isValid) {
      throw new Error(
        `Integrity Verification Failed: Calculated SHA-256 (${calculatedHash}) does not match expected (${expectedSha256.toLowerCase()}).`
      );
    }

    const blob = new Blob([merged], { type: 'application/vnd.android.package-archive' });

    return {
      success: true,
      blob,
      sha256: calculatedHash,
      fileSize: receivedBytes,
    };
  }

  /**
   * Prompts the user to install the verified update package.
   */
  promptInstallation(downloadUrl, verifiedBlob = null, fileName = 'indoor-navigation-update.apk') {
    const isNative = typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();

    if (isNative) {
      // In Android WebView, triggering download or direct link opens Android's Package Installer
      window.open(downloadUrl, '_system');
      return {
        action: 'android_intent_triggered',
        message: 'Opening Android Package Installer. Please confirm installation.',
      };
    }

    // In PWA / Web Browser
    if (verifiedBlob && typeof document !== 'undefined') {
      const blobUrl = URL.createObjectURL(verifiedBlob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);

      return {
        action: 'browser_apk_downloaded',
        message: 'Verified APK package downloaded. Open to install on an Android device.',
      };
    }

    // Fallback direct window open
    window.open(downloadUrl, '_blank');
    return {
      action: 'browser_opened',
      message: 'Download started in browser.',
    };
  }
}

export const updateService = new UpdateService();
