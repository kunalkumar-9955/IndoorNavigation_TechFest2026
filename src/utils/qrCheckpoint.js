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

  const trimmed = rawPayload.trim();
  if (!trimmed) {
    return {
      success: false,
      error: 'Empty checkpoint payload. Please scan or enter a valid QR code.',
    };
  }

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
