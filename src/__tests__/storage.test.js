import { describe, it, expect, beforeEach } from 'vitest';
import { storage, STORAGE_KEYS } from '../utils/storage';

describe('Storage Utility & Theme Persistence (Task 6 & Task 9)', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('stores and retrieves theme preference correctly', () => {
    storage.setItem(STORAGE_KEYS.THEME, 'high-contrast');
    const retrieved = storage.getItem(STORAGE_KEYS.THEME);
    expect(retrieved).toBe('high-contrast');
  });

  it('returns default value when key is not found', () => {
    const result = storage.getItem('non_existent_key', 'fallback_value');
    expect(result).toBe('fallback_value');
  });

  it('removes stored items', () => {
    storage.setItem('temp_key', { test: 123 });
    expect(storage.getItem('temp_key')).toEqual({ test: 123 });

    storage.removeItem('temp_key');
    expect(storage.getItem('temp_key')).toBeNull();
  });

  it('persists complex objects properly', () => {
    const preferences = {
      theme: 'dark',
      fontSize: 'large',
      reducedMotion: true,
      preferAccessible: true,
    };
    storage.setItem('user_prefs', preferences);
    expect(storage.getItem('user_prefs')).toEqual(preferences);
  });
});
