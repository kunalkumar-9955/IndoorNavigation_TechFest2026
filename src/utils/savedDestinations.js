/**
 * Saved Destinations Management Utility
 * Provides persistent bookmarking of verified indoor destinations with optional spoken nicknames.
 */

import { storage, STORAGE_KEYS } from './storage';

// Default initial saved destinations to ensure immediate voice-first usability
export const DEFAULT_SAVED_DESTINATIONS = [
  {
    id: 'SAVED_1',
    locationId: 'ROOM_103',
    name: 'Room 103 - Assistive Tech Lab',
    nickname: 'Lab',
    floorId: 'FLOOR_1',
    timestamp: Date.now(),
  },
  {
    id: 'SAVED_2',
    locationId: 'CAFETERIA',
    name: 'Cafeteria & Dining Hall',
    nickname: 'Cafeteria',
    floorId: 'FLOOR_1',
    timestamp: Date.now(),
  },
  {
    id: 'SAVED_3',
    locationId: 'ROOM_201',
    name: 'Room 201 - Central Library',
    nickname: 'Library',
    floorId: 'FLOOR_2',
    timestamp: Date.now(),
  },
];

/**
 * Retrieve all saved destinations from storage.
 * @returns {Array} List of saved destination objects
 */
export function getSavedDestinations() {
  const stored = storage.getItem(STORAGE_KEYS.SAVED_DESTINATIONS, null);
  if (!stored || !Array.isArray(stored) || stored.length === 0) {
    storage.setItem(STORAGE_KEYS.SAVED_DESTINATIONS, DEFAULT_SAVED_DESTINATIONS);
    return DEFAULT_SAVED_DESTINATIONS;
  }
  return stored;
}

/**
 * Save a verified mapped destination with an optional nickname.
 * @param {Object} location - Location object from map
 * @param {string} [nickname] - Optional spoken nickname
 * @returns {{ success: boolean, item?: Object, message?: string }}
 */
export function saveDestination(location, nickname = '') {
  if (!location || !(location.id || location.locationId)) {
    return { success: false, message: 'Invalid location object' };
  }

  const locId = location.id || location.locationId;
  const current = getSavedDestinations();

  // If already saved, update nickname
  const existingIdx = current.findIndex((item) => item.locationId === locId);
  const cleanNickname = (nickname || location.label || location.name || locId).trim();

  const savedItem = {
    id: existingIdx >= 0 ? current[existingIdx].id : `SAVED_${Date.now()}`,
    locationId: locId,
    name: location.label || location.name || locId,
    nickname: cleanNickname,
    floorId: location.floorId || 'FLOOR_1',
    timestamp: Date.now(),
  };

  let updated;
  if (existingIdx >= 0) {
    updated = [...current];
    updated[existingIdx] = savedItem;
  } else {
    updated = [savedItem, ...current];
  }

  storage.setItem(STORAGE_KEYS.SAVED_DESTINATIONS, updated);
  return { success: true, item: savedItem };
}

/**
 * Delete a saved destination by ID or location ID.
 * @param {string} idOrLocId - Saved entry ID or locationId
 * @returns {boolean} True if removed
 */
export function deleteSavedDestination(idOrLocId) {
  if (!idOrLocId) return false;
  const current = getSavedDestinations();
  const filtered = current.filter(
    (item) => item.id !== idOrLocId && item.locationId !== idOrLocId
  );
  storage.setItem(STORAGE_KEYS.SAVED_DESTINATIONS, filtered);
  return filtered.length < current.length;
}

/**
 * Searches saved destinations by nickname, name, or room number.
 * @param {string} query - Spoken query text
 * @returns {Object|null} Matching saved destination or null
 */
export function findSavedDestination(query) {
  if (!query || typeof query !== 'string') return null;
  const clean = query.toLowerCase().trim();
  const list = getSavedDestinations();

  return (
    list.find((item) => {
      const nick = (item.nickname || '').toLowerCase();
      const name = (item.name || '').toLowerCase();
      const locId = (item.locationId || '').toLowerCase();

      return (
        clean.includes(nick) ||
        nick.includes(clean) ||
        clean.includes(name) ||
        name.includes(clean) ||
        clean.includes(locId)
      );
    }) || null
  );
}
