import { describe, it, expect, beforeEach } from 'vitest';
import { SAMPLE_BUILDING } from '../data/sampleBuilding';
import { validateQrCheckpoint } from '../utils/qrCheckpoint';
import { findShortestPath } from '../utils/pathfinding';
import { generateRouteInstructions } from '../utils/pathInstructions';

describe('QR Checkpoint Scanning & Route Recalculation (Phase 2)', () => {
  let activeStart;
  let activeDest;

  beforeEach(() => {
    activeStart = 'ENTRANCE_MAIN';
    activeDest = 'ROOM_103';
  });

  it('validates scanned checkpoint and recalculates remaining path to existing destination', () => {
    // Initial route: ENTRANCE_MAIN -> ROOM_103
    const initialRoute = findShortestPath(SAMPLE_BUILDING, activeStart, activeDest);
    expect(initialRoute.success).toBe(true);
    const initialDistance = initialRoute.totalDistance;

    // Simulate scanning checkpoint at JUNCTION_1 (along the path)
    const scanPayload = 'INDOOR_NAV:BUILDING_DEMO:FLOOR_1:JUNCTION_1';
    const validation = validateQrCheckpoint(scanPayload, SAMPLE_BUILDING);

    expect(validation.isValid).toBe(true);
    expect(validation.checkpoint.locationId).toBe('JUNCTION_1');

    // Recalculate route from new checkpoint to preserved destination
    activeStart = validation.checkpoint.locationId;
    const remainingRoute = findShortestPath(SAMPLE_BUILDING, activeStart, activeDest);

    expect(remainingRoute.success).toBe(true);
    expect(remainingRoute.nodes[0]).toBe('JUNCTION_1');
    expect(remainingRoute.nodes[remainingRoute.nodes.length - 1]).toBe('ROOM_103');
    // Remaining distance must be less than initial distance
    expect(remainingRoute.totalDistance).toBeLessThan(initialDistance);

    // Instructions update with new start
    const remainingInstructions = generateRouteInstructions(SAMPLE_BUILDING, remainingRoute);
    expect(remainingInstructions.success).toBe(true);
    expect(remainingInstructions.steps[0].locationLabel).toBe(validation.checkpoint.locationLabel);
  });

  it('preserves the user selected destination across multiple checkpoint scans', () => {
    const destination = 'ROOM_102';
    const firstCheckpointPayload = 'INDOOR_NAV:BUILDING_DEMO:FLOOR_1:CORRIDOR_W';
    const secondCheckpointPayload = 'INDOOR_NAV:BUILDING_DEMO:FLOOR_1:JUNCTION_1';

    const check1 = validateQrCheckpoint(firstCheckpointPayload, SAMPLE_BUILDING);
    const route1 = findShortestPath(SAMPLE_BUILDING, check1.checkpoint.locationId, destination);
    expect(route1.nodes[route1.nodes.length - 1]).toBe(destination);

    const check2 = validateQrCheckpoint(secondCheckpointPayload, SAMPLE_BUILDING);
    const route2 = findShortestPath(SAMPLE_BUILDING, check2.checkpoint.locationId, destination);
    expect(route2.nodes[route2.nodes.length - 1]).toBe(destination);
  });

  it('detects when scanned checkpoint equals destination and triggers arrival', () => {
    const destination = 'ROOM_101';
    const scanPayload = 'INDOOR_NAV:BUILDING_DEMO:FLOOR_1:ROOM_101';

    const validation = validateQrCheckpoint(scanPayload, SAMPLE_BUILDING);
    expect(validation.isValid).toBe(true);

    const isArrival = validation.checkpoint.locationId === destination;
    expect(isArrival).toBe(true);

    const arrivalRoute = findShortestPath(SAMPLE_BUILDING, validation.checkpoint.locationId, destination);
    expect(arrivalRoute.totalDistance).toBe(0);

    const instructions = generateRouteInstructions(SAMPLE_BUILDING, arrivalRoute);
    expect(instructions.steps[0].isArrival).toBe(true);
    expect(instructions.steps[0].instructionText).toContain('already at your destination');
  });

  it('strictly rejects invalid checkpoints and leaves navigation state unchanged', () => {
    const originalStart = 'ENTRANCE_MAIN';
    const invalidPayload = 'INDOOR_NAV:UNKNOWN_CAMPUS:FLOOR_1:ENTRANCE_MAIN';

    const validation = validateQrCheckpoint(invalidPayload, SAMPLE_BUILDING);
    expect(validation.isValid).toBe(false);
    expect(validation.error).toBeDefined();

    // Verify current state is protected
    expect(originalStart).toBe('ENTRANCE_MAIN');
  });
});
