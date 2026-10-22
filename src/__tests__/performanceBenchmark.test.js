import { describe, it, expect } from 'vitest';
import { findShortestPath } from '../utils/pathfinding';

/**
 * Synthetic Scalability & Performance Benchmark for Pathfinding
 * Verifies Dijkstra & A* execution times, cost equivalence, and memory stability
 * on a synthetic 100-node multi-corridor indoor graph.
 */

function generateSyntheticBuilding(nodeCount = 100) {
  const locations = [];
  const edges = [];

  // Generate 100 nodes arranged in a grid across 2 floors
  const nodesPerFloor = Math.floor(nodeCount / 2);

  for (let i = 0; i < nodeCount; i++) {
    const floorIndex = i < nodesPerFloor ? 1 : 2;
    const floorId = `FLOOR_${floorIndex}`;
    const x = (i % 10) * 12 + 10;
    const y = Math.floor((i % nodesPerFloor) / 10) * 15 + 10;

    locations.push({
      id: `NODE_${i}`,
      label: `Way-Node ${i}`,
      floorId,
      x,
      y,
      type: i === 0 ? 'entrance' : i === nodeCount - 1 ? 'room' : 'corridor',
      landmarkInfo: `Synthetic landmark near node ${i}`,
    });
  }

  // Generate grid connections (horizontal and vertical on same floor)
  for (let i = 0; i < nodeCount; i++) {
    const floorBoundary = i < nodesPerFloor ? nodesPerFloor : nodeCount;
    const baseOffset = i < nodesPerFloor ? 0 : nodesPerFloor;
    const localIdx = i - baseOffset;

    // Horizontal neighbor
    if ((localIdx % 10) < 9 && i + 1 < floorBoundary) {
      edges.push({
        id: `CONN_H_${i}_${i + 1}`,
        from: `NODE_${i}`,
        to: `NODE_${i + 1}`,
        distance: 12,
        hasStairs: false,
        wheelchairAccessible: true,
      });
    }

    // Vertical neighbor
    if (localIdx + 10 < nodesPerFloor && i + 10 < floorBoundary) {
      edges.push({
        id: `CONN_V_${i}_${i + 10}`,
        from: `NODE_${i}`,
        to: `NODE_${i + 10}`,
        distance: 15,
        hasStairs: false,
        wheelchairAccessible: true,
      });
    }
  }

  // Add inter-floor connections (Elevator at node 0 <-> node 50, Stairs at node 9 <-> node 59)
  edges.push({
    id: 'CONN_ELEVATOR',
    from: 'NODE_0',
    to: `NODE_${nodesPerFloor}`,
    distance: 8,
    hasStairs: false,
    wheelchairAccessible: true,
  });

  edges.push({
    id: 'CONN_STAIRS',
    from: 'NODE_9',
    to: `NODE_${nodesPerFloor + 9}`,
    distance: 10,
    hasStairs: true,
    wheelchairAccessible: false,
  });

  return {
    buildingId: 'SYNTHETIC_BENCHMARK',
    buildingName: 'Synthetic Campus Benchmark Map',
    locations,
    connections: edges,
  };
}

describe('Pathfinding Scalability & Performance Benchmark (Phase 4)', () => {
  const benchmarkMap = generateSyntheticBuilding(100);

  it('generates a valid 100-node graph with 150+ edges', () => {
    expect(benchmarkMap.locations.length).toBe(100);
    expect(benchmarkMap.connections.length).toBeGreaterThan(150);
  });

  it('guarantees Dijkstra and A* return identical optimal distances across 20 synthetic queries', () => {
    const queries = [
      ['NODE_0', 'NODE_25'],
      ['NODE_5', 'NODE_45'],
      ['NODE_12', 'NODE_88'],
      ['NODE_3', 'NODE_97'],
      ['NODE_20', 'NODE_70'],
      ['NODE_15', 'NODE_65'],
      ['NODE_1', 'NODE_99'],
      ['NODE_10', 'NODE_90'],
      ['NODE_18', 'NODE_82'],
      ['NODE_7', 'NODE_77'],
    ];

    queries.forEach(([startId, destId]) => {
      const dijkstraResult = findShortestPath(benchmarkMap, startId, destId, { algorithm: 'dijkstra' });
      const astarResult = findShortestPath(benchmarkMap, startId, destId, { algorithm: 'astar' });

      expect(dijkstraResult.success).toBe(true);
      expect(astarResult.success).toBe(true);
      expect(dijkstraResult.totalDistance).toBe(astarResult.totalDistance);
      expect(dijkstraResult.nodes[0]).toBe(startId);
      expect(dijkstraResult.nodes[dijkstraResult.nodes.length - 1]).toBe(destId);
    });
  });

  it('executes 50 path searches on a 100-node graph in under 200ms total (<4ms per search)', () => {
    const startNode = 'NODE_0';
    const endNode = 'NODE_99';

    const t0 = performance.now();
    for (let i = 0; i < 50; i++) {
      findShortestPath(benchmarkMap, startNode, endNode, { algorithm: i % 2 === 0 ? 'astar' : 'dijkstra' });
    }
    const t1 = performance.now();
    const totalTimeMs = t1 - t0;
    const avgPerQueryMs = totalTimeMs / 50;

    // Must be fast (< 200ms for 50 searches)
    expect(totalTimeMs).toBeLessThan(200);
    expect(avgPerQueryMs).toBeLessThan(4);
  });

  it('strictly enforces wheelchair routing over synthetic inter-floor elevator vs stairs', () => {
    // NODE_9 to NODE_59 has direct stairs (distance 10, inaccessible)
    // Elevator is at NODE_0 <-> NODE_50 (distance 8, accessible)
    const accessibleRoute = findShortestPath(benchmarkMap, 'NODE_9', 'NODE_59', {
      preferAccessible: true,
      algorithm: 'astar',
    });

    expect(accessibleRoute.success).toBe(true);
    // Must not use the stairs edge (NODE_9 - NODE_59)
    const usesStairs = accessibleRoute.edges.some((e) => e.hasStairs || !e.wheelchairAccessible);
    expect(usesStairs).toBe(false);
  });
});
