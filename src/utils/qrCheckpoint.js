/**
 * QR Checkpoint Parser and Validator
 * 
 * Checkpoint payload format:
 * INDOOR_NAV:<BUILDING_ID>:<FLOOR_ID>:<LOCATION_ID>
 * Example:
 * INDOOR_NAV:BUILDING_DEMO:FLOOR_1:ENTRANCE_MAIN
 */

export const QR_PREFIX = 'INDOOR_NAV';

/**
 * Parses a raw QR code string payload into constituent components.
 * Supports:
 *  1. Standard formatted string: "INDOOR_NAV:BUILDING_DEMO:FLOOR_1:ENTRANCE_MAIN"
 *  2. JSON payload: '{"type":"INDOOR_NAV","buildingId":"...","floorId":"...","locationId":"..."}'
 *  3. URL with hash or query payload: "https://...#INDOOR_NAV:BUILDING_DEMO:FLOOR_1:ENTRANCE_MAIN"
 * 
 * @param {string} rawPayload - Raw scanned or entered QR string
 * @returns {{ success: boolean, data?: { buildingId: string, floorId: string, locationId: string, rawPayload: string }, error?: string }}
 */
export function parseQrCheckpoint(rawPayload) {
  if (typeof rawPayload !== 'string') {
    return {
      success: false,
      error: 'Invalid checkpoint payload: Payload must be a non-empty string.',
    };
  }

  let trimmed = rawPayload.trim();
  if (!trimmed) {
    return {
      success: false,
      error: 'Empty checkpoint payload. Please scan or enter a valid QR code.',
    };
  }

  // 1. Check if payload contains an embedded URL hash or query containing the INDOOR_NAV prefix
  if (trimmed.includes(QR_PREFIX + ':')) {
    const prefixIndex = trimmed.indexOf(QR_PREFIX + ':');
    // Extract the substring starting with INDOOR_NAV:
    const candidate = trimmed.substring(prefixIndex).split(/[?#& ]/)[0];
    if (candidate) {
      trimmed = candidate;
    }
  }

  // 2. Check for JSON format: '{"type":"INDOOR_NAV", ...}' or '{"buildingId": ...}'
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed);
      const buildingId = parsed.buildingId || parsed.building || parsed.b;
      const floorId = parsed.floorId || parsed.floor || parsed.f;
      const locationId = parsed.locationId || parsed.location || parsed.loc || parsed.l;

      if (!buildingId) {
        return { success: false, error: 'JSON checkpoint payload missing buildingId.' };
      }
      if (!floorId) {
        return { success: false, error: 'JSON checkpoint payload missing floorId.' };
      }
      if (!locationId) {
        return { success: false, error: 'JSON checkpoint payload missing locationId.' };
      }

      return {
        success: true,
        data: {
          buildingId: String(buildingId).trim(),
          floorId: String(floorId).trim(),
          locationId: String(locationId).trim(),
          rawPayload: trimmed,
        },
      };
    } catch {
      return {
        success: false,
        error: 'Malformed JSON checkpoint payload string.',
      };
    }
  }

  // 3. Standard colon-delimited format: INDOOR_NAV:BUILDING:FLOOR:LOCATION
  const parts = trimmed.split(':');

  if (parts.length !== 4) {
    return {
      success: false,
      error: `Malformed checkpoint payload. Expected format: "${QR_PREFIX}:BUILDING:FLOOR:LOCATION" (received ${parts.length} segment(s)).`,
    };
  }

  const [prefix, buildingId, floorId, locationId] = parts;

  if (prefix !== QR_PREFIX) {
    return {
      success: false,
      error: `Invalid checkpoint header prefix: "${prefix}". Expected "${QR_PREFIX}".`,
    };
  }

  if (!buildingId || !buildingId.trim()) {
    return {
      success: false,
      error: 'Checkpoint payload missing Building ID.',
    };
  }

  if (!floorId || !floorId.trim()) {
    return {
      success: false,
      error: 'Checkpoint payload missing Floor ID.',
    };
  }

  if (!locationId || !locationId.trim()) {
    return {
      success: false,
      error: 'Checkpoint payload missing Location ID.',
    };
  }

  return {
    success: true,
    data: {
      buildingId: buildingId.trim(),
      floorId: floorId.trim(),
      locationId: locationId.trim(),
      rawPayload: trimmed,
    },
  };
}

/**
 * Validates a parsed or raw QR checkpoint payload against the active building map model.
 * A checkpoint must NEVER update location state if invalid!
 * 
 * @param {string} payload - Raw QR code string
 * @param {Object} mapData - Active indoor building map data
 * @returns {{ isValid: boolean, error?: string, location?: Object, checkpoint?: Object }}
 */
export function validateQrCheckpoint(payload, mapData) {
  const parseResult = parseQrCheckpoint(payload);
  if (!parseResult.success) {
    return {
      isValid: false,
      error: parseResult.error,
    };
  }

  const { buildingId, floorId, locationId, rawPayload } = parseResult.data;

  if (!mapData || typeof mapData !== 'object') {
    return {
      isValid: false,
      error: 'Map data is unavailable. Cannot validate QR checkpoint.',
    };
  }

  // Check 1: Building match
  if (mapData.buildingId !== buildingId) {
    return {
      isValid: false,
      error: `Unknown building "${buildingId}". This checkpoint belongs to a different facility (current: "${mapData.buildingId}").`,
    };
  }

  // Check 2: Floor match
  const floor = (mapData.floors || []).find((f) => f.floorId === floorId);
  if (!floor) {
    return {
      isValid: false,
      error: `Unknown floor "${floorId}" for building "${mapData.buildingName}".`,
    };
  }

  // Check 3: Location match
  const location = (mapData.locations || []).find((l) => l.id === locationId);
  if (!location) {
    return {
      isValid: false,
      error: `Unknown location identifier "${locationId}". This checkpoint is not registered in the active map.`,
    };
  }

  // Check 4: Location floor consistency
  if (location.floorId !== floorId) {
    return {
      isValid: false,
      error: `Location "${locationId}" is registered on floor "${location.floorId}", but checkpoint indicated floor "${floorId}".`,
    };
  }

  return {
    isValid: true,
    location,
    checkpoint: {
      buildingId,
      buildingName: mapData.buildingName,
      floorId,
      floorName: floor.floorName,
      locationId,
      locationLabel: location.label,
      landmarkInfo: location.landmarkInfo || 'No additional landmark details.',
      rawPayload,
    },
  };
}

/**
 * Generates the standardized QR payload string for a given map location.
 */
export function generateQrPayload(buildingId, floorId, locationId) {
  return `${QR_PREFIX}:${buildingId}:${floorId}:${locationId}`;
}

/**
 * Returns an array of all valid, registered checkpoints defined in the building model.
 * Each item contains location info, floor info, coordinates, and standard payload string.
 *
 * @param {Object} mapData - Building map data object (e.g. SAMPLE_BUILDING)
 * @returns {Array<Object>} List of checkpoint descriptor objects
 */
export function getAllCheckpoints(mapData) {
  if (!mapData || !Array.isArray(mapData.locations)) {
    return [];
  }

  const buildingId = mapData.buildingId;
  const buildingName = mapData.buildingName || buildingId;
  const floorsMap = new Map((mapData.floors || []).map((f) => [f.floorId, f.floorName]));

  return mapData.locations.map((loc) => {
    const floorName = floorsMap.get(loc.floorId) || loc.floorId;
    const payload = generateQrPayload(buildingId, loc.floorId, loc.id);

    return {
      id: loc.id,
      label: loc.label,
      buildingId,
      buildingName,
      floorId: loc.floorId,
      floorName,
      type: loc.type,
      coordinates: loc.coordinates,
      landmarkInfo: loc.landmarkInfo || null,
      payload,
    };
  });
}

/**
 * Determines whether a scanned checkpoint represents an off-route deviation.
 * Returns true if user was on an active route and the scanned node is NOT in the remaining route nodes.
 *
 * @param {Object|null} activeRoute - The active route object from findShortestPath
 * @param {string} scannedLocationId - The validated checkpoint location ID
 * @returns {boolean} True if user is off-route
 */
export function isOffRoute(activeRoute, scannedLocationId) {
  if (!activeRoute || !Array.isArray(activeRoute.nodes) || activeRoute.nodes.length <= 1) {
    return false;
  }
  return !activeRoute.nodes.includes(scannedLocationId);
}

