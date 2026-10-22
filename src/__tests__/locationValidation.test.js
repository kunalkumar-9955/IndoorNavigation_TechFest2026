import { describe, it, expect } from 'vitest';
import { validateRouteEndpoints } from '../utils/mapValidator';
import { SAMPLE_BUILDING } from '../data/sampleBuilding';

describe('Location & Route Endpoint Validation (Task 4 & Task 9)', () => {
  it('accepts distinct, valid start and destination locations', () => {
    const result = validateRouteEndpoints(SAMPLE_BUILDING, 'ENTRANCE_MAIN', 'ROOM_101');
    expect(result.isValid).toBe(true);
    expect(result.error).toBeUndefined();
  });

  it('rejects when start and destination are identical', () => {
    const result = validateRouteEndpoints(SAMPLE_BUILDING, 'ENTRANCE_MAIN', 'ENTRANCE_MAIN');
    expect(result.isValid).toBe(false);
    expect(result.error).toContain('cannot be the same');
  });

  it('rejects when start location is missing', () => {
    const result = validateRouteEndpoints(SAMPLE_BUILDING, '', 'ROOM_101');
    expect(result.isValid).toBe(false);
    expect(result.error).toContain('starting location');
  });

  it('rejects when destination location is missing', () => {
    const result = validateRouteEndpoints(SAMPLE_BUILDING, 'ENTRANCE_MAIN', '');
    expect(result.isValid).toBe(false);
    expect(result.error).toContain('destination');
  });

  it('rejects when both locations are empty', () => {
    const result = validateRouteEndpoints(SAMPLE_BUILDING, '', '');
    expect(result.isValid).toBe(false);
    expect(result.error).toContain('both');
  });

  it('rejects if start location does not exist in the map', () => {
    const result = validateRouteEndpoints(SAMPLE_BUILDING, 'NON_EXISTENT_START', 'ROOM_101');
    expect(result.isValid).toBe(false);
    expect(result.error).toContain('does not exist in the map');
  });

  it('rejects if destination does not exist in the map', () => {
    const result = validateRouteEndpoints(SAMPLE_BUILDING, 'ENTRANCE_MAIN', 'NON_EXISTENT_DEST');
    expect(result.isValid).toBe(false);
    expect(result.error).toContain('does not exist in the map');
  });
});
