import { describe, it, expect } from 'vitest';
import { SAMPLE_BUILDING } from '../data/sampleBuilding';
import { dijkstra, aStar, findShortestPath } from '../utils/pathfinding';
import { generateRouteInstructions } from '../utils/pathInstructions';

describe('Pathfinding Engine: Dijkstra and A* (Phase 2)', () => {
  it('calculates the shortest path using Dijkstra on a single floor', () => {
    // Path from ENTRANCE_MAIN to ROOM_101
    const result = dijkstra(SAMPLE_BUILDING, 'ENTRANCE_MAIN', 'ROOM_101');
    expect(result.success).toBe(true);
    expect(result.nodes[0]).toBe('ENTRANCE_MAIN');
    expect(result.nodes[result.nodes.length - 1]).toBe('ROOM_101');
    expect(result.totalDistance).toBeGreaterThan(0);
    expect(result.edges.length).toBe(result.nodes.length - 1);
  });

  it('calculates the shortest path using A* and confirms A* and Dijkstra agree on cost', () => {
    const dijkstraResult = dijkstra(SAMPLE_BUILDING, 'ENTRANCE_MAIN', 'ROOM_103');
    const astarResult = aStar(SAMPLE_BUILDING, 'ENTRANCE_MAIN', 'ROOM_103');

    expect(dijkstraResult.success).toBe(true);
    expect(astarResult.success).toBe(true);
    expect(astarResult.totalDistance).toBe(dijkstraResult.totalDistance);
    expect(astarResult.nodes).toEqual(dijkstraResult.nodes);
  });

  it('handles start equals destination as a trivial 0-meter route', () => {
    const result = dijkstra(SAMPLE_BUILDING, 'ROOM_101', 'ROOM_101');
    expect(result.success).toBe(true);
    expect(result.totalDistance).toBe(0);
    expect(result.nodes).toEqual(['ROOM_101']);
    expect(result.edges).toHaveLength(0);

    const astarResult = aStar(SAMPLE_BUILDING, 'ROOM_101', 'ROOM_101');
    expect(astarResult.success).toBe(true);
    expect(astarResult.totalDistance).toBe(0);
  });

  it('strictly excludes stairs and enforces step-free paths in wheelchair accessibility mode', () => {
    // Cross-floor route: FLOOR_1 Entrance to FLOOR_2 Room 201
    // Standard mode allows stairs
    const standardRoute = dijkstra(SAMPLE_BUILDING, 'CORRIDOR_E', 'JUNCTION_F2', {
      wheelchairOnly: false,
    });
    expect(standardRoute.success).toBe(true);

    // Wheelchair mode: stairs must NEVER be used; elevator must be chosen
    const wheelchairRoute = dijkstra(SAMPLE_BUILDING, 'CORRIDOR_E', 'JUNCTION_F2', {
      wheelchairOnly: true,
    });
    expect(wheelchairRoute.success).toBe(true);
    expect(wheelchairRoute.nodes).toContain('LIFT_1');
    expect(wheelchairRoute.nodes).toContain('LIFT_2');
    expect(wheelchairRoute.nodes).not.toContain('STAIRS_1');
    expect(wheelchairRoute.nodes).not.toContain('STAIRS_2');

    // Confirm no edges in wheelchair route contain stairs
    wheelchairRoute.edges.forEach((edge) => {
      expect(edge.hasStairs).toBe(false);
      expect(edge.wheelchairAccessible).toBe(true);
    });
  });

  it('explains clearly and does not crash when no wheelchair route exists', () => {
    // If destination is STAIRS_2 and wheelchairOnly is true, it is impossible without climbing stairs
    const result = dijkstra(SAMPLE_BUILDING, 'ENTRANCE_MAIN', 'STAIRS_2', {
      wheelchairOnly: true,
    });
    expect(result.success).toBe(false);
    expect(result.unreachable).toBe(true);
    expect(result.error).toContain('wheelchair-accessible');
  });

  it('safely handles missing or unknown endpoints without crashing', () => {
    const invalidStart = dijkstra(SAMPLE_BUILDING, 'UNKNOWN_NODE', 'ROOM_101');
    expect(invalidStart.success).toBe(false);
    expect(invalidStart.error).toContain('Start location');

    const invalidDest = aStar(SAMPLE_BUILDING, 'ENTRANCE_MAIN', 'NON_EXISTENT');
    expect(invalidDest.success).toBe(false);
    expect(invalidDest.error).toContain('Destination');

    const emptyStart = findShortestPath(SAMPLE_BUILDING, '', 'ROOM_101');
    expect(emptyStart.success).toBe(false);
  });

  it('safely handles malformed map data without crashing', () => {
    const result = dijkstra(null, 'A', 'B');
    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });
});

describe('Turn-by-Turn Instruction Generator (Phase 2)', () => {
  it('generates sequential instructions following route order', () => {
    const route = dijkstra(SAMPLE_BUILDING, 'ENTRANCE_MAIN', 'ROOM_101');
    const instructions = generateRouteInstructions(SAMPLE_BUILDING, route);

    expect(instructions.success).toBe(true);
    expect(instructions.steps.length).toBeGreaterThan(1);
    expect(instructions.totalDistance).toBe(route.totalDistance);
    expect(instructions.estimatedSeconds).toBeGreaterThan(0);

    // Final step is arrival
    const lastStep = instructions.steps[instructions.steps.length - 1];
    expect(lastStep.isArrival).toBe(true);
    expect(lastStep.instructionText).toContain('arrived at your destination');
  });

  it('generates floor-change instructions for vertical transit via elevator', () => {
    const route = dijkstra(SAMPLE_BUILDING, 'ENTRANCE_MAIN', 'ROOM_201', { wheelchairOnly: true });
    const instructions = generateRouteInstructions(SAMPLE_BUILDING, route);

    expect(instructions.success).toBe(true);
    const floorChangeStep = instructions.steps.find((s) => s.isFloorChange);
    expect(floorChangeStep).toBeDefined();
    expect(floorChangeStep.instructionText).toContain('Elevator');
  });

  it('handles single node route (start is destination)', () => {
    const route = dijkstra(SAMPLE_BUILDING, 'ROOM_101', 'ROOM_101');
    const instructions = generateRouteInstructions(SAMPLE_BUILDING, route);

    expect(instructions.success).toBe(true);
    expect(instructions.steps).toHaveLength(1);
    expect(instructions.steps[0].isArrival).toBe(true);
    expect(instructions.steps[0].instructionText).toContain('already at your destination');
  });
});
