/**
 * Map Validation and Graph Processing Utilities
 * Prepares the indoor map data for validation and future graph pathfinding (A* / Dijkstra).
 */

const VALID_LOCATION_TYPES = new Set([
  'entrance',
  'corridor',
  'junction',
  'room',
  'stairs',
  'lift',
  'exit',
  'restroom',
  'landmark',
]);

/**
 * Validates the indoor map data structure according to schema requirements.
 * @param {Object} mapData - The indoor building map data structure
 * @returns {{ isValid: boolean, errors: string[], stats: Object }}
 */
export function validateMapData(mapData) {
  const errors = [];

  if (!mapData || typeof mapData !== 'object') {
    return {
      isValid: false,
      errors: ['Map data must be a valid non-null object.'],
      stats: { locationCount: 0, edgeCount: 0, floorCount: 0 },
    };
  }

  // 1. Validate Building Header
  if (!mapData.buildingId || typeof mapData.buildingId !== 'string') {
    errors.push('Missing or invalid buildingId (must be a non-empty string).');
  }
  if (!mapData.buildingName || typeof mapData.buildingName !== 'string') {
    errors.push('Missing or invalid buildingName (must be a non-empty string).');
  }

  // 2. Validate Floors
  if (!Array.isArray(mapData.floors) || mapData.floors.length === 0) {
    errors.push('Map must contain an array of at least one floor.');
  }

  const floorIds = new Set();
  (mapData.floors || []).forEach((floor, idx) => {
    if (!floor.floorId || typeof floor.floorId !== 'string') {
      errors.push(`Floor at index ${idx} is missing a valid floorId.`);
    } else if (floorIds.has(floor.floorId)) {
      errors.push(`Duplicate floorId detected: "${floor.floorId}".`);
    } else {
      floorIds.add(floor.floorId);
    }

    if (!floor.floorName || typeof floor.floorName !== 'string') {
      errors.push(`Floor "${floor.floorId || idx}" is missing a valid floorName.`);
    }
  });

  // 3. Validate Locations
  if (!Array.isArray(mapData.locations) || mapData.locations.length === 0) {
    errors.push('Map must contain an array of at least one navigable location.');
  }

  const locationIds = new Set();
  (mapData.locations || []).forEach((loc, idx) => {
    if (!loc.id || typeof loc.id !== 'string') {
      errors.push(`Location at index ${idx} is missing a valid id string.`);
      return;
    }
    if (locationIds.has(loc.id)) {
      errors.push(`Duplicate location id detected: "${loc.id}".`);
    } else {
      locationIds.add(loc.id);
    }

    if (!loc.label || typeof loc.label !== 'string') {
      errors.push(`Location "${loc.id}" is missing a descriptive label.`);
    }

    if (!loc.floorId || !floorIds.has(loc.floorId)) {
      errors.push(`Location "${loc.id}" references an unknown floorId: "${loc.floorId}".`);
    }

    if (!loc.type || !VALID_LOCATION_TYPES.has(loc.type)) {
      errors.push(`Location "${loc.id}" has an invalid type: "${loc.type}".`);
    }

    if (typeof loc.x !== 'number' || typeof loc.y !== 'number' || isNaN(loc.x) || isNaN(loc.y)) {
      errors.push(`Location "${loc.id}" has invalid coordinate numbers (x: ${loc.x}, y: ${loc.y}).`);
    }
  });

  // 4. Validate Connections (Edges)
  if (!Array.isArray(mapData.connections)) {
    errors.push('Map connections must be an array.');
  }

  const connectionIds = new Set();
  (mapData.connections || []).forEach((conn, idx) => {
    const connLabel = conn.id || `index_${idx}`;
    if (!conn.id || typeof conn.id !== 'string') {
      errors.push(`Connection at index ${idx} is missing an id string.`);
    } else if (connectionIds.has(conn.id)) {
      errors.push(`Duplicate connection id detected: "${conn.id}".`);
    } else {
      connectionIds.add(conn.id);
    }

    if (!conn.from || !locationIds.has(conn.from)) {
      errors.push(`Connection "${connLabel}" references non-existent "from" location: "${conn.from}".`);
    }

    if (!conn.to || !locationIds.has(conn.to)) {
      errors.push(`Connection "${connLabel}" references non-existent "to" location: "${conn.to}".`);
    }

    if (conn.from && conn.to && conn.from === conn.to) {
      errors.push(`Connection "${connLabel}" cannot connect a location to itself.`);
    }

    if (typeof conn.distance !== 'number' || isNaN(conn.distance) || conn.distance <= 0) {
      errors.push(`Connection "${connLabel}" must have a positive distance weight (> 0). Found: ${conn.distance}.`);
    }

    if (typeof conn.wheelchairAccessible !== 'boolean') {
      errors.push(`Connection "${connLabel}" wheelchairAccessible property must be a boolean.`);
    }

    if (typeof conn.hasStairs !== 'boolean') {
      errors.push(`Connection "${connLabel}" hasStairs property must be a boolean.`);
    }
  });

  return {
    isValid: errors.length === 0,
    errors,
    stats: {
      locationCount: locationIds.size,
      edgeCount: connectionIds.size,
      floorCount: floorIds.size,
    },
  };
}

/**
 * Builds an adjacency list for graph traversal / pathfinding algorithms (A* or Dijkstra).
 * By default creates bidirectional graph unless bidirectional is explicitly set to false.
 * @param {Object} mapData - Validated indoor map data
 * @param {Object} [options] - Filtering options (e.g. wheelchairOnly)
 * @returns {Record<string, Array<{ to: string, distance: number, wheelchairAccessible: boolean, hasStairs: boolean, isRestricted: boolean, edgeId: string }>>}
 */
export function buildGraphAdjacency(mapData, options = {}) {
  const { wheelchairOnly = false, bidirectional = true } = options;
  const adjacency = {};

  (mapData.locations || []).forEach((loc) => {
    adjacency[loc.id] = [];
  });

  (mapData.connections || []).forEach((conn) => {
    // If wheelchair only requested, skip inaccessible edges or edges with stairs
    if (wheelchairOnly) {
      if (!conn.wheelchairAccessible || conn.hasStairs || conn.isRestricted) {
        return;
      }
    }

    if (!adjacency[conn.from]) adjacency[conn.from] = [];
    if (!adjacency[conn.to]) adjacency[conn.to] = [];

    adjacency[conn.from].push({
      to: conn.to,
      distance: conn.distance,
      wheelchairAccessible: conn.wheelchairAccessible,
      hasStairs: conn.hasStairs,
      isRestricted: conn.isRestricted || false,
      edgeId: conn.id,
      description: conn.description || '',
    });

    if (bidirectional) {
      adjacency[conn.to].push({
        to: conn.from,
        distance: conn.distance,
        wheelchairAccessible: conn.wheelchairAccessible,
        hasStairs: conn.hasStairs,
        isRestricted: conn.isRestricted || false,
        edgeId: `${conn.id}_rev`,
        description: conn.description || '',
      });
    }
  });

  return adjacency;
}

/**
 * Validates start and destination selection.
 * @param {Object} mapData - Indoor map data
 * @param {string} startId - Start location ID
 * @param {string} destinationId - Destination location ID
 * @returns {{ isValid: boolean, error?: string }}
 */
export function validateRouteEndpoints(mapData, startId, destinationId) {
  if (!startId && !destinationId) {
    return { isValid: false, error: 'Please select both a start location and a destination.' };
  }
  if (!startId) {
    return { isValid: false, error: 'Please select a starting location.' };
  }
  if (!destinationId) {
    return { isValid: false, error: 'Please select a destination.' };
  }
  if (startId === destinationId) {
    return {
      isValid: false,
      error: 'Start and destination locations cannot be the same. Please choose distinct locations.',
    };
  }

  const locationMap = new Map((mapData.locations || []).map((loc) => [loc.id, loc]));
  if (!locationMap.has(startId)) {
    return { isValid: false, error: `Selected start location "${startId}" does not exist in the map.` };
  }
  if (!locationMap.has(destinationId)) {
    return { isValid: false, error: `Selected destination "${destinationId}" does not exist in the map.` };
  }

  return { isValid: true };
}

/**
 * Finds a location by its ID.
 */
export function getLocationById(mapData, locationId) {
  if (!mapData || !mapData.locations) return null;
  return mapData.locations.find((loc) => loc.id === locationId) || null;
}

/**
 * Gets all locations for a specific floor.
 */
export function getLocationsByFloor(mapData, floorId) {
  if (!mapData || !mapData.locations) return [];
  return mapData.locations.filter((loc) => loc.floorId === floorId);
}
