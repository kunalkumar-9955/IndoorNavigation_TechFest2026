/**
 * Safe LocalStorage Utility with in-memory fallback.
 * Ensures the application never crashes if localStorage is disabled or throws a security exception.
 */

const memoryStore = {};

const isLocalStorageAvailable = () => {
  try {
    const testKey = '__nav_storage_test__';
    window.localStorage.setItem(testKey, testKey);
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
};

const hasLocalStorage = typeof window !== 'undefined' && isLocalStorageAvailable();

export const storage = {
  getItem: (key, defaultValue = null) => {
    try {
      if (hasLocalStorage) {
        const value = window.localStorage.getItem(key);
        return value !== null ? JSON.parse(value) : defaultValue;
      }
      return Object.prototype.hasOwnProperty.call(memoryStore, key)
        ? memoryStore[key]
        : defaultValue;
    } catch {
      return defaultValue;
    }
  },

  setItem: (key, value) => {
    try {
      const serialized = JSON.stringify(value);
      if (hasLocalStorage) {
        window.localStorage.setItem(key, serialized);
      }
      memoryStore[key] = value;
      return true;
    } catch {
      memoryStore[key] = value;
      return false;
    }
  },

  removeItem: (key) => {
    try {
      if (hasLocalStorage) {
        window.localStorage.removeItem(key);
      }
      delete memoryStore[key];
      return true;
    } catch {
      delete memoryStore[key];
      return false;
    }
  },

  clear: () => {
    try {
      if (hasLocalStorage) {
        window.localStorage.clear();
      }
      Object.keys(memoryStore).forEach((key) => delete memoryStore[key]);
      return true;
    } catch {
      return false;
    }
  },

  isAvailable: () => hasLocalStorage,
};

export const STORAGE_KEYS = {
  THEME: 'indoor_nav_theme',
  FONT_SIZE: 'indoor_nav_font_size',
  REDUCED_MOTION: 'indoor_nav_reduced_motion',
  PREFER_ACCESSIBLE: 'indoor_nav_prefer_accessible',
  VOICE_RATE: 'indoor_nav_voice_rate',
  VOICE_VOLUME: 'indoor_nav_voice_volume',
  LANGUAGE: 'indoor_nav_language',
  SAVED_DESTINATIONS: 'indoor_nav_saved_destinations',
};
