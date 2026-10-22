import React from 'react';
import { useApp } from '../context/AppContext';
import { ArrowLeftRight, RotateCcw, AlertTriangle, CheckCircle, Navigation, MapPin, Accessibility, Cpu } from 'lucide-react';

export function LocationSelector() {
  const {
    buildingData,
    selectedFloorId,
    setSelectedFloorId,
    originalStartLocationId,
    setStartLocationId,
    destinationLocationId,
    setDestinationLocationId,
    originalStartLocation,
    destinationLocation,
    routeValidation,
    swapStartAndDestination,
    clearRouteSelections,
    preferAccessible,
    setPreferAccessible,
    routingAlgorithm,
    setRoutingAlgorithm,
    announceVoice,
  } = useApp();

  const floors = buildingData?.floors || [];
  const allLocations = buildingData?.locations || [];

  // Categorize locations for accessible screen-reader navigation
  const categorizeLocations = (locs) => {
    const categories = {
      entrances: { title: 'Entrances & Exits', items: [] },
      rooms: { title: 'Offices & Rooms', items: [] },
      junctions: { title: 'Corridor Junctions', items: [] },
      vertical: { title: 'Stairs & Elevators', items: [] },
      facilities: { title: 'Services & Landmarks', items: [] },
    };

    locs.forEach((loc) => {
      if (loc.type === 'entrance' || loc.type === 'exit') {
        categories.entrances.items.push(loc);
      } else if (loc.type === 'room') {
        categories.rooms.items.push(loc);
      } else if (loc.type === 'junction' || loc.type === 'corridor') {
        categories.junctions.items.push(loc);
      } else if (loc.type === 'stairs' || loc.type === 'lift') {
        categories.vertical.items.push(loc);
      } else {
        categories.facilities.items.push(loc);
      }
    });

    return categories;
  };

  const categories = categorizeLocations(allLocations);

  const handleStartChange = (e) => {
    const val = e.target.value;
    setStartLocationId(val);
    const loc = allLocations.find((l) => l.id === val);
    if (loc) {
      announceVoice(`Selected starting departure point: ${loc.label}`);
    }
  };

  const handleDestinationChange = (e) => {
    const val = e.target.value;
    setDestinationLocationId(val);
    const loc = allLocations.find((l) => l.id === val);
    if (loc) {
      announceVoice(`Selected target destination: ${loc.label}`);
    }
  };

  const handleFloorChange = (e) => {
    const floorId = e.target.value;
    setSelectedFloorId(floorId);
    const floor = floors.find((f) => f.floorId === floorId);
    announceVoice(`Switched map view to ${floor?.floorName || floorId}`);
  };

  const toggleAccessibleProfile = () => {
    const nextVal = !preferAccessible;
    setPreferAccessible(nextVal);
    announceVoice(
      `Switched routing profile to ${nextVal ? 'Wheelchair Step-Free (avoiding stairs)' : 'Standard Navigable'}`
    );
  };

  return (
    <section className="section-card" aria-labelledby="location-selector-heading">
      <div className="section-header">
        <h2 id="location-selector-heading">
          <Navigation size={22} aria-hidden="true" />
          Location & Destination Selection
        </h2>
        <span className="phase-notice-badge">Interactive Routing Controls</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {/* Floor Selection */}
        <div>
          <label htmlFor="floor-select">
            <strong>Active Floor Plan View:</strong>
          </label>
          <select
            id="floor-select"
            value={selectedFloorId}
            onChange={handleFloorChange}
            aria-label="Select building floor to display"
          >
            {floors.map((floor) => (
              <option key={floor.floorId} value={floor.floorId}>
                {floor.floorName} (Level {floor.floorLevel})
              </option>
            ))}
          </select>
          <small style={{ color: 'var(--text-muted)', display: 'block', marginTop: '0.25rem' }}>
            {floors.find((f) => f.floorId === selectedFloorId)?.description}
          </small>
        </div>

        {/* Start Location Selection */}
        <div>
          <label htmlFor="start-location-select">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <MapPin size={18} color="var(--accent-accessible)" aria-hidden="true" />
              <strong>Starting Departure Point:</strong>
            </span>
          </label>
          <select
            id="start-location-select"
            value={originalStartLocationId || ''}
            onChange={handleStartChange}
            aria-label="Select origin starting location"
          >
            <option value="">-- Choose Starting Point --</option>
            {Object.entries(categories).map(([key, group]) =>
              group.items.length > 0 ? (
                <optgroup key={key} label={group.title}>
                  {group.items.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.label} ({loc.floorId} • {loc.type})
                    </option>
                  ))}
                </optgroup>
              ) : null
            )}
          </select>
          {originalStartLocation?.landmarkInfo && (
            <p
              style={{
                fontSize: '0.85rem',
                color: 'var(--text-secondary)',
                marginTop: '0.35rem',
                padding: '0.4rem 0.6rem',
                backgroundColor: 'var(--bg-surface-elevated)',
                borderRadius: 'var(--border-radius-sm)',
              }}
            >
              <strong>Landmark Cue:</strong> {originalStartLocation.landmarkInfo}
            </p>
          )}
        </div>

        {/* Destination Selection */}
        <div>
          <label htmlFor="destination-location-select">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <Navigation size={18} color="var(--primary)" aria-hidden="true" />
              <strong>Destination Target:</strong>
            </span>
          </label>
          <select
            id="destination-location-select"
            value={destinationLocationId || ''}
            onChange={handleDestinationChange}
            aria-label="Select target destination location"
          >
            <option value="">-- Choose Destination --</option>
            {Object.entries(categories).map(([key, group]) =>
              group.items.length > 0 ? (
                <optgroup key={key} label={group.title}>
                  {group.items.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.label} ({loc.floorId} • {loc.type})
                    </option>
                  ))}
                </optgroup>
              ) : null
            )}
          </select>
          {destinationLocation?.landmarkInfo && (
            <p
              style={{
                fontSize: '0.85rem',
                color: 'var(--text-secondary)',
                marginTop: '0.35rem',
                padding: '0.4rem 0.6rem',
                backgroundColor: 'var(--bg-surface-elevated)',
                borderRadius: 'var(--border-radius-sm)',
              }}
            >
              <strong>Landmark Cue:</strong> {destinationLocation.landmarkInfo}
            </p>
          )}
        </div>

        {/* Quick Profile & Algorithm Controls */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
          <div>
            <span style={{ display: 'block', fontWeight: 600, fontSize: '0.9rem', marginBottom: '0.35rem' }}>
              Accessibility Profile:
            </span>
            <button
              type="button"
              className={`btn ${preferAccessible ? 'btn-primary' : 'btn-secondary'}`}
              onClick={toggleAccessibleProfile}
              style={{ width: '100%', justifyContent: 'flex-start' }}
              aria-pressed={preferAccessible}
              aria-label={`Accessibility Profile: ${preferAccessible ? 'Wheelchair Step-Free' : 'Standard Navigable'}`}
            >
              <Accessibility size={18} aria-hidden="true" />
              <span>{preferAccessible ? '✓ Wheelchair Step-Free' : 'Standard Navigable'}</span>
            </button>
          </div>

          <div>
            <span style={{ display: 'block', fontWeight: 600, fontSize: '0.9rem', marginBottom: '0.35rem' }}>
              Pathfinding Algorithm:
            </span>
            <div style={{ display: 'flex', gap: '0.35rem' }}>
              <button
                type="button"
                className={`btn ${routingAlgorithm === 'astar' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: 1, padding: '0.4rem 0.6rem', fontSize: '0.85rem' }}
                onClick={() => setRoutingAlgorithm('astar')}
                aria-pressed={routingAlgorithm === 'astar'}
              >
                <Cpu size={16} aria-hidden="true" />
                <span>A*</span>
              </button>
              <button
                type="button"
                className={`btn ${routingAlgorithm === 'dijkstra' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: 1, padding: '0.4rem 0.6rem', fontSize: '0.85rem' }}
                onClick={() => setRoutingAlgorithm('dijkstra')}
                aria-pressed={routingAlgorithm === 'dijkstra'}
              >
                <Cpu size={16} aria-hidden="true" />
                <span>Dijkstra</span>
              </button>
            </div>
          </div>
        </div>

        {/* Validation Status Box */}
        {!routeValidation.isValid ? (
          <div
            role="alert"
            style={{
              padding: '0.75rem 1rem',
              borderRadius: 'var(--border-radius-sm)',
              backgroundColor: 'var(--accent-warning-bg)',
              border: '2px solid var(--accent-warning)',
              color: 'var(--text-primary)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
            }}
          >
            <AlertTriangle size={20} color="var(--accent-warning)" aria-hidden="true" />
            <div>
              <strong>Selection Notice: </strong>
              <span>{routeValidation.error}</span>
            </div>
          </div>
        ) : (
          <div
            style={{
              padding: '0.75rem 1rem',
              borderRadius: 'var(--border-radius-sm)',
              backgroundColor: 'var(--accent-accessible-bg)',
              border: '2px solid var(--accent-accessible)',
              color: 'var(--text-primary)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
            }}
          >
            <CheckCircle size={20} color="var(--accent-accessible)" aria-hidden="true" />
            <div>
              <strong>Route Configured: </strong>
              <span>
                From {originalStartLocation?.label} to {destinationLocation?.label}
              </span>
            </div>
          </div>
        )}

        {/* Action Controls */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={swapStartAndDestination}
            disabled={!originalStartLocationId || !destinationLocationId}
            aria-label="Swap starting location and destination"
          >
            <ArrowLeftRight size={18} aria-hidden="true" />
            <span>Swap Start & Destination</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={clearRouteSelections}
            aria-label="Clear location selections"
          >
            <RotateCcw size={18} aria-hidden="true" />
            <span>Clear Selections</span>
          </button>
        </div>
      </div>
    </section>
  );
}
