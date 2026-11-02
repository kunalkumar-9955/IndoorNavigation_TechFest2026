import { describe, it, expect } from 'vitest';
import {
  parseQrCheckpoint,
  validateQrCheckpoint,
  generateQrPayload,
  getAllCheckpoints,
  isOffRoute,
} from '../utils/qrCheckpoint';
import { SAMPLE_BUILDING } from '../data/sampleBuilding';

describe('QR Checkpoint Parser & Validator (Task 5 & Task 9)', () => {
  it('correctly parses a well-formed checkpoint payload', () => {
    const raw = 'INDOOR_NAV:BUILDING_DEMO:FLOOR_1:ENTRANCE_MAIN';
    const result = parseQrCheckpoint(raw);

    expect(result.success).toBe(true);
    expect(result.data.buildingId).toBe('BUILDING_DEMO');
    expect(result.data.floorId).toBe('FLOOR_1');
    expect(result.data.locationId).toBe('ENTRANCE_MAIN');
  });

  it('correctly parses a JSON formatted checkpoint payload', () => {
    const jsonPayload = JSON.stringify({
      type: 'INDOOR_NAV',
      buildingId: 'BUILDING_DEMO',
      floorId: 'FLOOR_1',
      locationId: 'ROOM_101',
    });
    const result = parseQrCheckpoint(jsonPayload);

    expect(result.success).toBe(true);
    expect(result.data.buildingId).toBe('BUILDING_DEMO');
    expect(result.data.floorId).toBe('FLOOR_1');
    expect(result.data.locationId).toBe('ROOM_101');
  });

  it('correctly extracts payload from a URL with hash', () => {
    const url = 'https://indoornav.example.com/#INDOOR_NAV:BUILDING_DEMO:FLOOR_1:JUNCTION_1';
    const result = parseQrCheckpoint(url);

    expect(result.success).toBe(true);
    expect(result.data.buildingId).toBe('BUILDING_DEMO');
    expect(result.data.floorId).toBe('FLOOR_1');
    expect(result.data.locationId).toBe('JUNCTION_1');
  });

  it('rejects malformed payloads with missing segments or incorrect prefix', () => {
    expect(parseQrCheckpoint('INVALID_PREFIX:BUILDING_DEMO:FLOOR_1:ENTRANCE').success).toBe(false);
    expect(parseQrCheckpoint('INDOOR_NAV:BUILDING_DEMO:FLOOR_1').success).toBe(false);
    expect(parseQrCheckpoint('INDOOR_NAV:BUILDING_DEMO:FLOOR_1:ENTRANCE:EXTRA').success).toBe(false);
    expect(parseQrCheckpoint('').success).toBe(false);
    expect(parseQrCheckpoint(null).success).toBe(false);
  });

  it('validates a registered checkpoint against the active building model', () => {
    const payload = 'INDOOR_NAV:BUILDING_DEMO:FLOOR_1:ROOM_101';
    const validation = validateQrCheckpoint(payload, SAMPLE_BUILDING);

    expect(validation.isValid).toBe(true);
    expect(validation.checkpoint.locationId).toBe('ROOM_101');
    expect(validation.checkpoint.buildingId).toBe('BUILDING_DEMO');
    expect(validation.checkpoint.floorId).toBe('FLOOR_1');
    expect(validation.checkpoint.locationLabel).toBe('Room 101 - Student Support Office');
  });

  it('strictly rejects unknown buildings and does not update state', () => {
    const payload = 'INDOOR_NAV:OTHER_BUILDING:FLOOR_1:ENTRANCE_MAIN';
    const validation = validateQrCheckpoint(payload, SAMPLE_BUILDING);

    expect(validation.isValid).toBe(false);
    expect(validation.error).toContain('belongs to a different facility');
  });

  it('strictly rejects unknown floors', () => {
    const payload = 'INDOOR_NAV:BUILDING_DEMO:FLOOR_99:ENTRANCE_MAIN';
    const validation = validateQrCheckpoint(payload, SAMPLE_BUILDING);

    expect(validation.isValid).toBe(false);
    expect(validation.error).toContain('Unknown floor "FLOOR_99"');
  });

  it('strictly rejects unknown location identifiers', () => {
    const payload = 'INDOOR_NAV:BUILDING_DEMO:FLOOR_1:NON_EXISTENT_ROOM';
    const validation = validateQrCheckpoint(payload, SAMPLE_BUILDING);

    expect(validation.isValid).toBe(false);
    expect(validation.error).toContain('Unknown location identifier');
  });

  it('strictly rejects location when specified on the wrong floor', () => {
    // ROOM_201 is on FLOOR_2, not FLOOR_1
    const payload = 'INDOOR_NAV:BUILDING_DEMO:FLOOR_1:ROOM_201';
    const validation = validateQrCheckpoint(payload, SAMPLE_BUILDING);

    expect(validation.isValid).toBe(false);
    expect(validation.error).toContain('is registered on floor "FLOOR_2"');
  });

  it('generates a valid QR payload using generateQrPayload helper', () => {
    const generated = generateQrPayload('BUILDING_DEMO', 'FLOOR_1', 'INFO_DESK');
    expect(generated).toBe('INDOOR_NAV:BUILDING_DEMO:FLOOR_1:INFO_DESK');

    const validation = validateQrCheckpoint(generated, SAMPLE_BUILDING);
    expect(validation.isValid).toBe(true);
  });

  it('retrieves all registered checkpoints with valid payloads via getAllCheckpoints', () => {
    const all = getAllCheckpoints(SAMPLE_BUILDING);
    expect(all.length).toBe(SAMPLE_BUILDING.locations.length);
    expect(all.length).toBeGreaterThan(5);

    const first = all[0];
    expect(first.payload).toContain('INDOOR_NAV:BUILDING_DEMO:');
    expect(first.label).toBeDefined();
    expect(first.floorName).toBeDefined();
  });

  it('identifies off-route deviations correctly using isOffRoute', () => {
    const mockRoute = {
      success: true,
      nodes: ['ENTRANCE_MAIN', 'CORRIDOR_W', 'JUNCTION_1', 'ROOM_101'],
    };

    // Nodes on route
    expect(isOffRoute(mockRoute, 'JUNCTION_1')).toBe(false);
    expect(isOffRoute(mockRoute, 'ROOM_101')).toBe(false);

    // Node off route (e.g. user turned into Room 102 or elevator)
    expect(isOffRoute(mockRoute, 'ROOM_102')).toBe(true);
    expect(isOffRoute(mockRoute, 'ELEVATOR_1')).toBe(true);
  });
});

