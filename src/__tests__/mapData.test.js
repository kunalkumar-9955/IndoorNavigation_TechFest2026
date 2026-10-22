import { describe, it, expect } from 'vitest';
import { SAMPLE_BUILDING } from '../data/sampleBuilding';
import { validateMapData, buildGraphAdjacency } from '../utils/mapValidator';

describe('Indoor Map Data Model & Validator (Task 3 & Task 9)', () => {
  it('validates the sample building dataset with zero schema errors', () => {
    const result = validateMapData(SAMPLE_BUILDING);
    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('contains required building metadata and floors', () => {
    expect(SAMPLE_BUILDING.buildingId).toBe('BUILDING_DEMO');
    expect(SAMPLE_BUILDING.buildingName).toBeDefined();
    expect(SAMPLE_BUILDING.isSampleData).toBe(true);
    expect(SAMPLE_BUILDING.floors.length).toBeGreaterThanOrEqual(1);

    const floorIds = SAMPLE_BUILDING.floors.map((f) => f.floorId);
    expect(floorIds).toContain('FLOOR_1');
  });

  it('contains at least one entrance, multiple corridors, two junctions, and four rooms', () => {
    const locations = SAMPLE_BUILDING.locations;
    const entrances = locations.filter((loc) => loc.type === 'entrance');
    const corridors = locations.filter((loc) => loc.type === 'corridor');
    const junctions = locations.filter((loc) => loc.type === 'junction');
    const rooms = locations.filter((loc) => loc.type === 'room');

    expect(entrances.length).toBeGreaterThanOrEqual(1);
    expect(corridors.length).toBeGreaterThanOrEqual(2);
    expect(junctions.length).toBeGreaterThanOrEqual(2);
    expect(rooms.length).toBeGreaterThanOrEqual(4);
  });

  it('contains at least one stairs connection clearly marked as stairs and an accessible route option', () => {
    const stairsConnections = SAMPLE_BUILDING.connections.filter(
      (c) => c.hasStairs === true || c.wheelchairAccessible === false
    );
    expect(stairsConnections.length).toBeGreaterThanOrEqual(1);
    expect(stairsConnections[0].hasStairs).toBe(true);

    const accessibleConnections = SAMPLE_BUILDING.connections.filter(
      (c) => c.wheelchairAccessible === true && c.hasStairs === false
    );
    expect(accessibleConnections.length).toBeGreaterThan(0);
  });

  it('ensures every connection references valid locations in the locations array', () => {
    const locationIdSet = new Set(SAMPLE_BUILDING.locations.map((loc) => loc.id));

    SAMPLE_BUILDING.connections.forEach((conn) => {
      expect(locationIdSet.has(conn.from)).toBe(true);
      expect(locationIdSet.has(conn.to)).toBe(true);
      expect(conn.from).not.toBe(conn.to);
    });
  });

  it('ensures all connection distances/edge weights are valid positive numbers (> 0)', () => {
    SAMPLE_BUILDING.connections.forEach((conn) => {
      expect(typeof conn.distance).toBe('number');
      expect(conn.distance).toBeGreaterThan(0);
      expect(isNaN(conn.distance)).toBe(false);
    });
  });

  it('builds a valid graph adjacency list ready for pathfinding', () => {
    const adjacency = buildGraphAdjacency(SAMPLE_BUILDING);
    expect(adjacency).toBeDefined();
    expect(adjacency['ENTRANCE_MAIN']).toBeDefined();
    expect(adjacency['ENTRANCE_MAIN'].length).toBeGreaterThan(0);

    // Check wheelchair-only filtering
    const accessibleAdjacency = buildGraphAdjacency(SAMPLE_BUILDING, { wheelchairOnly: true });
    // STAIRS_1 should not have connections in wheelchair-only mode
    const stairEdges = accessibleAdjacency['STAIRS_1'] || [];
    expect(stairEdges.filter((e) => e.hasStairs)).toHaveLength(0);
  });
});
