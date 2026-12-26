/**
 * Client-Side Update Checker & APK Verification Service
 * Handles:
 * 1. Version queries against /api/releases/check
 * 2. Cryptographic SHA-256 verification using Web Crypto API
 * 3. Bilingual voice & screen-reader announcements
 * 4. User-authorized Android installation flow & PWA update messaging
 */

import { Capacitor, registerPlugin } from '@capacitor/core';

const UpdateInstaller = registerPlugin('UpdateInstaller');

export const CURRENT_CLIENT_VERSION = {
  versionName: '1.0.1',
  versionCode: 4,
  applicationId: 'com.kunal.microsofttechfest2026',
  channel: 'stable',
};

const POSTPONE_KEY_PREFIX = 'postponed_update_v';
const SERVER_URL_KEY = 'api_server_url';

export async function getInstalledAppVersion() {
  if (!Capacitor.isNativePlatform()) return CURRENT_CLIENT_VERSION;
  const nativeInfo = await UpdateInstaller.getAppInfo();
  if (
    !nativeInfo.applicationId ||
    !Number.isInteger(Number(nativeInfo.versionCode)) ||
    Number(nativeInfo.versionCode) < 1
  ) {
    throw new Error('The installed Android version metadata is invalid.');
  }
  return {
    ...CURRENT_CLIENT_VERSION,
    versionName: nativeInfo.versionName,
    versionCode: Number(nativeInfo.versionCode),
    applicationId: nativeInfo.applicationId,
  };
}

/**
 * Resolves the active backend API base URL.
 * Order of priority:
 * 1. User/runtime configured URL in localStorage ('api_server_url')
 * 2. window.__API_BASE__
 * 3. import.meta.env.VITE_API_BASE_URL
 * 4. Development runtime -> Local backend; production requires an explicit API URL.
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
  if (import.meta.env.DEV) {
    return Capacitor.isNativePlatform() ? 'http://10.0.2.2:3001' : 'http://localhost:3001';
  }
  return '';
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

    let installedVersion;
    try {
      installedVersion = await getInstalledAppVersion();
    } catch (err) {
      this.isChecking = false;
      return {
        updateAvailable: false,
        error: err.message || 'Unable to read the installed Android app version.',
        currentVersion: CURRENT_CLIENT_VERSION,
      };
    }

    const primaryBase = getApiBaseUrl();
    if (!primaryBase) {
      this.isChecking = false;
      return {
        updateAvailable: false,
        error: 'Production release API URL is not configured.',
        currentVersion: installedVersion,
      };
    }

    let lastError = null;

    try {
      const base = primaryBase;
      try {
        const url = `${base}/api/releases/check?versionCode=${installedVersion.versionCode}&applicationId=${encodeURIComponent(installedVersion.applicationId)}&channel=${installedVersion.channel}`;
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

        if (!data.updateAvailable || !data.release) {
          return {
            updateAvailable: false,
            currentVersion: installedVersion,
          };
        }
        if (
          data.release.applicationId !== installedVersion.applicationId ||
          Number(data.release.versionCode) <= installedVersion.versionCode ||
          !/^[a-f0-9]{64}$/i.test(data.release.sha256 || '') ||
          !data.release.downloadUrl
        ) {
          throw new Error('The published release metadata is incomplete or incompatible with this installation.');
        }

        const isPostponed = !data.isMandatory && this.isPostponed(data.release.versionCode);
        const result = {
          updateAvailable: true,
          isMandatory: Boolean(data.isMandatory),
          isPostponed,
          release: data.release,
          currentVersion: installedVersion,
        };

        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('app-update-available', { detail: result }));
        }

        return result;
      } catch (err) {
        lastError = err;
      }
    } finally {
      this.isChecking = false;
    }

    console.warn('Update check warning:', lastError?.message || 'Network error');
    return {
      updateAvailable: false,
      error: lastError?.message || 'Unable to check for updates.',
      currentVersion: installedVersion,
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
    if (!/^[a-f0-9]{64}$/i.test(expectedSha256 || '')) {
      throw new Error('A valid 64-character SHA-256 checksum is required.');
    }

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
  async promptInstallation(downloadUrl, verifiedBlob = null, fileName = 'indoor-navigation-update.apk') {
    const isNative = typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();

    if (isNative && !verifiedBlob) {
      throw new Error('Download and verify the APK before opening the Android installer.');
    }
    if (isNative && verifiedBlob) {
      const bytes = new Uint8Array(await verifiedBlob.arrayBuffer());
      let binary = '';
      const chunkSize = 0x8000;
      for (let offset = 0; offset < bytes.length; offset += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
      }
      const base64 = btoa(binary);
      const nativeResult = await UpdateInstaller.installApk({
        base64,
        fileName,
      });
      if (nativeResult?.action === 'permission_required') {
        return nativeResult;
      }
      return {
        action: 'android_package_installer_opened',
        message: nativeResult?.message || 'Opening Android Package Installer. Please confirm installation.',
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
