/**
 * Pathfinding Engine: Dijkstra and A* Algorithms
 * Supports indoor building graphs with wheelchair accessibility constraints,
 * elevation/floor transitions, and guaranteed optimal distance calculation.
 */

import { buildGraphAdjacency, getLocationById } from './mapValidator';

/**
 * Calculates an admissible heuristic distance between two nodes for A*.
 * Ensures the heuristic never overestimates true graph distance.
 */
function calculateHeuristic(mapData, nodeAId, nodeBId) {
  if (nodeAId === nodeBId) return 0;

  const locA = getLocationById(mapData, nodeAId);
  const locB = getLocationById(mapData, nodeBId);

  if (!locA || !locB) return 0;

  // If on different floors, floor elevation can be factored conservatively
  const floorPenalty = locA.floorId !== locB.floorId ? 4.0 : 0;

  if (
    typeof locA.x !== 'number' ||
    typeof locA.y !== 'number' ||
    typeof locB.x !== 'number' ||
    typeof locB.y !== 'number'
  ) {
    return floorPenalty;
  }

  const dx = locA.x - locB.x;
  const dy = locA.y - locB.y;
  const euclidean = Math.sqrt(dx * dx + dy * dy);

  // In our canvas, 90 px represents ~5.0m (ratio ~0.055).
  // A conservative scale factor of 0.04 guarantees admissibility (never overestimating).
  const scale = 0.04;
  return euclidean * scale + floorPenalty;
}

/**
 * Validates pathfinding request parameters.
 */
function validatePathfindingInputs(mapData, startId, destinationId) {
  if (!mapData || typeof mapData !== 'object') {
    return { valid: false, error: 'Invalid or missing map data.' };
  }

  if (!startId || typeof startId !== 'string') {
    return { valid: false, error: 'Start location ID is required.' };
  }

  if (!destinationId || typeof destinationId !== 'string') {
    return { valid: false, error: 'Destination location ID is required.' };
  }

  const startLoc = getLocationById(mapData, startId);
  const destLoc = getLocationById(mapData, destinationId);

  if (!startLoc) {
    return { valid: false, error: `Start location "${startId}" was not found in the map.` };
  }

  if (!destLoc) {
    return { valid: false, error: `Destination "${destinationId}" was not found in the map.` };
  }

  return { valid: true, startLoc, destLoc };
}

/**
 * Dijkstra Shortest Path Algorithm
 * 
 * @param {Object} mapData - Validated indoor map data
 * @param {string} startId - Origin location identifier
 * @param {string} destinationId - Target destination identifier
 * @param {Object} [options] - Options: { wheelchairOnly?: boolean }
 * @returns {Object} Route result with status, nodes, edges, and totalDistance
 */
export function dijkstra(mapData, startId, destinationId, options = {}) {
  const { wheelchairOnly = false } = options;

  const inputCheck = validatePathfindingInputs(mapData, startId, destinationId);
  if (!inputCheck.valid) {
    return {
      success: false,
      algorithm: 'dijkstra',
      error: inputCheck.error,
      nodes: [],
      edges: [],
      totalDistance: 0,
    };
  }

  // Trivial route: start is destination
  if (startId === destinationId) {
    return {
      success: true,
      algorithm: 'dijkstra',
      nodes: [startId],
      edges: [],
      totalDistance: 0,
      wheelchairOnly,
    };
  }

  const adjacency = buildGraphAdjacency(mapData, { wheelchairOnly });

  const distances = {};
  const previous = {};
  const unvisited = new Set();

  (mapData.locations || []).forEach((loc) => {
    distances[loc.id] = Infinity;
    previous[loc.id] = null;
    unvisited.add(loc.id);
  });

  distances[startId] = 0;

  while (unvisited.size > 0) {
    // Find unvisited node with smallest distance
    let current = null;
    let smallestDist = Infinity;

    unvisited.forEach((nodeId) => {
      if (distances[nodeId] < smallestDist) {
        smallestDist = distances[nodeId];
        current = nodeId;
      }
    });

    if (current === null || smallestDist === Infinity) {
      // Remaining nodes are unreachable
      break;
    }

    if (current === destinationId) {
      // Target reached
      break;
    }

    unvisited.delete(current);

    const neighbors = adjacency[current] || [];
    for (const neighbor of neighbors) {
      if (!unvisited.has(neighbor.to)) continue;

      const alt = distances[current] + neighbor.distance;
      if (alt < distances[neighbor.to]) {
        distances[neighbor.to] = alt;
        previous[neighbor.to] = {
          from: current,
          to: neighbor.to,
          distance: neighbor.distance,
          edgeId: neighbor.edgeId,
          wheelchairAccessible: neighbor.wheelchairAccessible,
          hasStairs: neighbor.hasStairs,
          isRestricted: neighbor.isRestricted,
          description: neighbor.description,
        };
      }
    }
  }

  if (distances[destinationId] === Infinity) {
    const errorMsg = wheelchairOnly
      ? `No step-free wheelchair-accessible route exists between "${inputCheck.startLoc.label}" and "${inputCheck.destLoc.label}". Inaccessible stairs or restricted areas prevent navigation.`
      : `No navigable path exists between "${inputCheck.startLoc.label}" and "${inputCheck.destLoc.label}". The locations are disconnected.`;

    return {
      success: false,
      algorithm: 'dijkstra',
      unreachable: true,
      wheelchairOnly,
      error: errorMsg,
      nodes: [],
      edges: [],
      totalDistance: 0,
    };
  }

  // Reconstruct path
  const nodes = [];
  const edges = [];
  let curr = destinationId;

  while (curr !== startId) {
    nodes.unshift(curr);
    const edgeInfo = previous[curr];
    if (!edgeInfo) break;
    edges.unshift(edgeInfo);
    curr = edgeInfo.from;
  }
  nodes.unshift(startId);

  const roundedDistance = Math.round(distances[destinationId] * 10) / 10;

  return {
    success: true,
    algorithm: 'dijkstra',
    nodes,
    edges,
    totalDistance: roundedDistance,
    wheelchairOnly,
  };
}

/**
 * A* (A-Star) Pathfinding Algorithm
 * Uses admissible Euclidean heuristic combined with graph weights.
 * 
 * @param {Object} mapData - Validated indoor map data
 * @param {string} startId - Origin location identifier
 * @param {string} destinationId - Target destination identifier
 * @param {Object} [options] - Options: { wheelchairOnly?: boolean }
 * @returns {Object} Route result with status, nodes, edges, and totalDistance
 */
export function aStar(mapData, startId, destinationId, options = {}) {
  const { wheelchairOnly = false } = options;

  const inputCheck = validatePathfindingInputs(mapData, startId, destinationId);
  if (!inputCheck.valid) {
    return {
      success: false,
      algorithm: 'astar',
      error: inputCheck.error,
      nodes: [],
      edges: [],
      totalDistance: 0,
    };
  }

  // Trivial route: start is destination
  if (startId === destinationId) {
    return {
      success: true,
      algorithm: 'astar',
      nodes: [startId],
      edges: [],
      totalDistance: 0,
      wheelchairOnly,
    };
  }

  const adjacency = buildGraphAdjacency(mapData, { wheelchairOnly });

  const openSet = new Set([startId]);
  const cameFrom = {};

  const gScore = {}; // Cost from start along best known path
  const fScore = {}; // Estimated total cost (gScore + heuristic)

  (mapData.locations || []).forEach((loc) => {
    gScore[loc.id] = Infinity;
    fScore[loc.id] = Infinity;
  });

  gScore[startId] = 0;
  fScore[startId] = calculateHeuristic(mapData, startId, destinationId);

  while (openSet.size > 0) {
    // Current is the node in openSet having lowest fScore
    let current = null;
    let lowestF = Infinity;

    openSet.forEach((nodeId) => {
      if (fScore[nodeId] < lowestF) {
        lowestF = fScore[nodeId];
        current = nodeId;
      }
    });

    if (current === destinationId) {
      // Destination reached
      const nodes = [];
      const edges = [];
      let step = destinationId;

      while (step !== startId) {
        nodes.unshift(step);
        const edgeInfo = cameFrom[step];
        if (!edgeInfo) break;
        edges.unshift(edgeInfo);
        step = edgeInfo.from;
      }
      nodes.unshift(startId);

      const roundedDistance = Math.round(gScore[destinationId] * 10) / 10;

      return {
        success: true,
        algorithm: 'astar',
        nodes,
        edges,
        totalDistance: roundedDistance,
        wheelchairOnly,
      };
    }

    openSet.delete(current);

    const neighbors = adjacency[current] || [];
    for (const neighbor of neighbors) {
      const tentativeG = gScore[current] + neighbor.distance;

      if (tentativeG < gScore[neighbor.to]) {
        cameFrom[neighbor.to] = {
          from: current,
          to: neighbor.to,
          distance: neighbor.distance,
          edgeId: neighbor.edgeId,
          wheelchairAccessible: neighbor.wheelchairAccessible,
          hasStairs: neighbor.hasStairs,
          isRestricted: neighbor.isRestricted,
          description: neighbor.description,
        };
        gScore[neighbor.to] = tentativeG;
        fScore[neighbor.to] = tentativeG + calculateHeuristic(mapData, neighbor.to, destinationId);

        if (!openSet.has(neighbor.to)) {
          openSet.add(neighbor.to);
        }
      }
    }
  }

  const errorMsg = wheelchairOnly
    ? `No step-free wheelchair-accessible route exists between "${inputCheck.startLoc.label}" and "${inputCheck.destLoc.label}". Inaccessible stairs or restricted areas prevent navigation.`
    : `No navigable path exists between "${inputCheck.startLoc.label}" and "${inputCheck.destLoc.label}". The locations are disconnected.`;

  return {
    success: false,
    algorithm: 'astar',
    unreachable: true,
    wheelchairOnly,
    error: errorMsg,
    nodes: [],
    edges: [],
    totalDistance: 0,
  };
}

/**
 * Universal pathfinding solver that selects between Dijkstra and A*.
 */
export function findShortestPath(mapData, startId, destinationId, options = {}) {
  const { algorithm = 'astar', wheelchairOnly, preferAccessible, ...rest } = options;
  const isWheelchair = Boolean(wheelchairOnly || preferAccessible);
  const solverOptions = { ...rest, wheelchairOnly: isWheelchair };

  if (algorithm === 'dijkstra') {
    return dijkstra(mapData, startId, destinationId, solverOptions);
  }
  return aStar(mapData, startId, destinationId, solverOptions);
}
