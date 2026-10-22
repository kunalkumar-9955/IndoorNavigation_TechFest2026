import { describe, it, expect } from 'vitest';
import { parseQrCheckpoint, validateQrCheckpoint, generateQrPayload } from '../utils/qrCheckpoint';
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
});
