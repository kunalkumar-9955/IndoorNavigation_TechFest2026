import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Map as MapIcon, Info, Layers, Eye, Table as TableIcon } from 'lucide-react';

export function IndoorMapViewer() {
  const {
    buildingData,
    selectedFloorId,
    setSelectedFloorId,
    startLocationId,
    setStartLocationId,
    destinationLocationId,
    setDestinationLocationId,
    activeRoute,
    currentStepIndex,
    announceVoice,
  } = useApp();

  const [activeModalNode, setActiveModalNode] = useState(null);
  const [viewMode, setViewMode] = useState('visual'); // 'visual' | 'table'

  const floors = buildingData?.floors || [];
  const currentFloor = floors.find((f) => f.floorId === selectedFloorId) || floors[0];

  // Filter locations and connections for current floor
  const floorLocations = (buildingData?.locations || []).filter(
    (loc) => loc.floorId === selectedFloorId
  );

  const locationMap = new Map((buildingData?.locations || []).map((l) => [l.id, l]));

  const floorConnections = (buildingData?.connections || []).filter((conn) => {
    const fromLoc = locationMap.get(conn.from);
    const toLoc = locationMap.get(conn.to);
    return fromLoc?.floorId === selectedFloorId && toLoc?.floorId === selectedFloorId;
  });

  const routeNodes = activeRoute?.success ? activeRoute.nodes || [] : [];
  const routeNodeSet = new Set(routeNodes);
  const routeEdgeSet = new Set();
  for (let i = 0; i < routeNodes.length - 1; i++) {
    routeEdgeSet.add(`${routeNodes[i]}->${routeNodes[i + 1]}`);
    routeEdgeSet.add(`${routeNodes[i + 1]}->${routeNodes[i]}`);
  }
  const currentNavNodeId = routeNodes[currentStepIndex] || null;

  const handleNodeClick = (node) => {
    setActiveModalNode(node);
    announceVoice(
      `Focused ${node.label}, type ${node.type}. Landmark: ${node.landmarkInfo || 'None'}`
    );
  };

  const setAsStart = (nodeId) => {
    setStartLocationId(nodeId);
    const node = locationMap.get(nodeId);
    announceVoice(`Set ${node?.label} as starting location.`);
    setActiveModalNode(null);
  };

  const setAsDestination = (nodeId) => {
    setDestinationLocationId(nodeId);
    const node = locationMap.get(nodeId);
    announceVoice(`Set ${node?.label} as destination.`);
    setActiveModalNode(null);
  };

  // Node color & badge generator
  const getNodeFill = (loc) => {
    if (loc.id === startLocationId) return '#22c55e'; // Green for Start
    if (loc.id === destinationLocationId) return '#38bdf8'; // Blue for Destination
    if (loc.type === 'entrance') return '#10b981';
    if (loc.type === 'stairs') return '#f59e0b';
    if (loc.type === 'lift') return '#8b5cf6';
    if (loc.type === 'room') return '#475569';
    if (loc.type === 'restroom') return '#06b6d4';
    return '#334155';
  };

  return (
    <section className="section-card" aria-labelledby="map-viewer-heading">
      <div className="section-header">
        <h2 id="map-viewer-heading">
          <MapIcon size={22} aria-hidden="true" />
          Interactive Indoor Floor Map
        </h2>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setViewMode(viewMode === 'visual' ? 'table' : 'visual')}
            aria-label={`Switch to ${viewMode === 'visual' ? 'Accessible Table View' : 'Visual Map View'}`}
          >
            {viewMode === 'visual' ? (
              <>
                <TableIcon size={18} aria-hidden="true" />
                <span>Accessible Table View</span>
              </>
            ) : (
              <>
                <Eye size={18} aria-hidden="true" />
                <span>Visual Map View</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Demo Prototype Clarification Notice */}
      <div
        role="note"
        style={{
          padding: '0.75rem 1rem',
          backgroundColor: 'var(--bg-surface-elevated)',
          borderLeft: '4px solid var(--primary)',
          borderRadius: 'var(--border-radius-sm)',
          fontSize: '0.9rem',
          display: 'flex',
          gap: '0.65rem',
          alignItems: 'flex-start',
        }}
      >
        <Info size={20} color="var(--primary)" aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
        <div>
          <strong>Phase 1 Floor Map Disclaimer: </strong>
          This map renders sample architectural graph data for prototype testing. Selected locations
          represent demo starting points; live physical positioning via sensors or radio beacons is
          not claimed in Phase 1.
        </div>
      </div>

      {/* Floor Tab Switcher */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
        <span style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <Layers size={18} aria-hidden="true" />
          Select Floor Level:
        </span>
        {floors.map((floor) => (
          <button
            key={floor.floorId}
            type="button"
            className={`btn ${selectedFloorId === floor.floorId ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setSelectedFloorId(floor.floorId)}
            aria-pressed={selectedFloorId === floor.floorId}
          >
            {floor.floorName}
          </button>
        ))}
      </div>

      {viewMode === 'visual' ? (
        /* Visual SVG Map */
        <div className="map-container" tabIndex={0} aria-label={`Floor map view of ${currentFloor.floorName}`}>
          <svg
            className="map-svg"
            viewBox="0 0 800 500"
            role="img"
            aria-label={`Architectural layout of ${currentFloor.floorName}. Contains ${floorLocations.length} locations.`}
          >
            {/* Background Grid Pattern */}
            <defs>
              <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="var(--map-grid)" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="800" height="500" fill="url(#grid)" />

            {/* Hallway / Connection Lines */}
            {floorConnections.map((conn) => {
              const from = locationMap.get(conn.from);
              const to = locationMap.get(conn.to);
              if (!from || !to) return null;

              const isStairs = conn.hasStairs;
              const isWheelchair = conn.wheelchairAccessible;
              const isRouteEdge = routeEdgeSet.has(`${conn.from}->${conn.to}`);

              return (
                <g key={conn.id}>
                  {/* Highlighted active route edge */}
                  {isRouteEdge && (
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke="#38bdf8"
                      strokeWidth={11}
                      strokeLinecap="round"
                      opacity={0.85}
                    />
                  )}
                  <line
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke={
                      isRouteEdge
                        ? '#0284c7'
                        : isStairs
                        ? 'var(--map-edge-stairs)'
                        : isWheelchair
                        ? 'var(--map-edge-accessible)'
                        : 'var(--map-edge)'
                    }
                    strokeWidth={isRouteEdge ? 6 : isStairs ? 5 : 6}
                    strokeDasharray={isStairs ? '6 4' : 'none'}
                    strokeLinecap="round"
                    opacity={isRouteEdge ? 1.0 : 0.8}
                  />
                  {/* Midpoint distance label */}
                  <text
                    x={(from.x + to.x) / 2}
                    y={(from.y + to.y) / 2 - 8}
                    fill={isRouteEdge ? 'var(--primary)' : 'var(--text-muted)'}
                    fontSize="11"
                    textAnchor="middle"
                    fontWeight="700"
                  >
                    {conn.distance}m {isStairs ? '⚠️ Stairs' : ''}
                  </text>
                </g>
              );
            })}

            {/* Location Nodes */}
            {floorLocations.map((loc) => {
              const isStart = loc.id === startLocationId;
              const isDest = loc.id === destinationLocationId;
              const isCurrentNav = loc.id === currentNavNodeId;
              const isOnRoute = routeNodeSet.has(loc.id);
              const fill = getNodeFill(loc);

              return (
                <g
                  key={loc.id}
                  className="map-node"
                  tabIndex={0}
                  role="button"
                  aria-label={`${loc.label}, type ${loc.type}. ${isStart ? 'Current Start Location.' : ''} ${isDest ? 'Current Destination.' : ''} ${isCurrentNav ? 'Active Step Point.' : ''} Click to select.`}
                  onClick={() => handleNodeClick(loc)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleNodeClick(loc);
                    }
                  }}
                  transform={`translate(${loc.x}, ${loc.y})`}
                >
                  {/* Intermediate route node ring */}
                  {isOnRoute && !isStart && !isDest && !isCurrentNav && (
                    <circle r="18" fill="none" stroke="#38bdf8" strokeWidth="2.5" opacity="0.8" />
                  )}
                  {/* Active Step golden navigation ring */}
                  {isCurrentNav && (
                    <circle r="26" fill="none" stroke="#facc15" strokeWidth="4" strokeDasharray="5 3" />
                  )}
                  {/* High contrast pulse rings for Start & Destination */}
                  {isStart && (
                    <circle r="22" fill="none" stroke="#22c55e" strokeWidth="4" opacity="0.8" />
                  )}
                  {isDest && (
                    <circle r="22" fill="none" stroke="#38bdf8" strokeWidth="4" opacity="0.8" />
                  )}

                  {/* Node Shape */}
                  {loc.type === 'room' ? (
                    <rect
                      x="-14"
                      y="-14"
                      width="28"
                      height="28"
                      rx="4"
                      fill={fill}
                      stroke="var(--map-node-border)"
                      strokeWidth="2.5"
                    />
                  ) : loc.type === 'stairs' ? (
                    <polygon
                      points="0,-16 16,14 -16,14"
                      fill={fill}
                      stroke="#ffffff"
                      strokeWidth="2.5"
                    />
                  ) : (
                    <circle
                      r="14"
                      fill={fill}
                      stroke="var(--map-node-border)"
                      strokeWidth="2.5"
                    />
                  )}

                  {/* Marker text or badge */}
                  <text
                    y="4"
                    fill="#ffffff"
                    fontSize="11"
                    fontWeight="800"
                    textAnchor="middle"
                    pointerEvents="none"
                  >
                    {isStart ? 'S' : isDest ? 'D' : loc.type === 'entrance' ? 'IN' : ''}
                  </text>

                  {/* Location Label Tag */}
                  <g transform="translate(0, 24)" pointerEvents="none">
                    <rect
                      x={-loc.label.length * 3.6}
                      y="-10"
                      width={loc.label.length * 7.2}
                      height="16"
                      rx="3"
                      fill="rgba(11, 15, 25, 0.85)"
                    />
                    <text
                      y="2"
                      fill="#ffffff"
                      fontSize="10"
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      {loc.label}
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>

          {/* Visual Map Legend */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '1rem',
              fontSize: '0.85rem',
              backgroundColor: 'var(--bg-surface-elevated)',
              padding: '0.75rem 1rem',
              borderRadius: 'var(--border-radius-sm)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <span style={{ fontWeight: 700 }}>Map Legend:</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                style={{
                  width: '12px',
                  height: '12px',
                  borderRadius: '50%',
                  backgroundColor: '#22c55e',
                  display: 'inline-block',
                }}
              />
              Start (S)
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                style={{
                  width: '12px',
                  height: '12px',
                  borderRadius: '50%',
                  backgroundColor: '#38bdf8',
                  display: 'inline-block',
                }}
              />
              Destination (D)
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                style={{
                  width: '12px',
                  height: '12px',
                  borderRadius: '3px',
                  backgroundColor: '#475569',
                  display: 'inline-block',
                }}
              />
              Room
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                style={{
                  width: '12px',
                  height: '12px',
                  backgroundColor: '#f59e0b',
                  display: 'inline-block',
                }}
              />
              Stairs (Warning)
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                style={{
                  width: '18px',
                  height: '4px',
                  backgroundColor: 'var(--accent-accessible)',
                  display: 'inline-block',
                }}
              />
              Wheelchair Route
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                style={{
                  width: '18px',
                  height: '6px',
                  borderRadius: '3px',
                  backgroundColor: '#38bdf8',
                  display: 'inline-block',
                }}
              />
              Active Route
            </span>
          </div>
        </div>
      ) : (
        /* Accessible Table Fallback for Screen Readers */
        <div style={{ overflowX: 'auto' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '0.95rem',
            }}
            aria-label={`Detailed location directory for ${currentFloor.floorName}`}
          >
            <thead>
              <tr style={{ borderBottom: '2px solid var(--border-prominent)', textAlign: 'left' }}>
                <th style={{ padding: '0.75rem' }}>Location Name</th>
                <th style={{ padding: '0.75rem' }}>Type</th>
                <th style={{ padding: '0.75rem' }}>Landmark Description</th>
                <th style={{ padding: '0.75rem' }}>Accessible</th>
                <th style={{ padding: '0.75rem' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {floorLocations.map((loc) => {
                const isStart = loc.id === startLocationId;
                const isDest = loc.id === destinationLocationId;
                return (
                  <tr
                    key={loc.id}
                    style={{
                      borderBottom: '1px solid var(--border-subtle)',
                      backgroundColor: isStart
                        ? 'var(--accent-accessible-bg)'
                        : isDest
                        ? 'var(--accent-info-bg)'
                        : 'transparent',
                    }}
                  >
                    <td style={{ padding: '0.75rem', fontWeight: 600 }}>
                      {loc.label}
                      {isStart && <span style={{ color: 'var(--accent-accessible)', marginLeft: '6px' }}>[Start]</span>}
                      {isDest && <span style={{ color: 'var(--primary)', marginLeft: '6px' }}>[Destination]</span>}
                    </td>
                    <td style={{ padding: '0.75rem', textTransform: 'capitalize' }}>{loc.type}</td>
                    <td style={{ padding: '0.75rem' }}>{loc.landmarkInfo}</td>
                    <td style={{ padding: '0.75rem' }}>
                      {loc.accessible ? '✓ Step-free' : '⚠️ Has Stairs'}
                    </td>
                    <td style={{ padding: '0.75rem', display: 'flex', gap: '0.4rem' }}>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ minHeight: '34px', padding: '0.3rem 0.6rem', fontSize: '0.85rem' }}
                        onClick={() => setAsStart(loc.id)}
                      >
                        Set Start
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ minHeight: '34px', padding: '0.3rem 0.6rem', fontSize: '0.85rem' }}
                        onClick={() => setAsDestination(loc.id)}
                      >
                        Set Dest
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Node Detail Modal / Overlay */}
      {activeModalNode && (
        <div
          role="dialog"
          aria-labelledby="node-modal-title"
          aria-modal="true"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem',
          }}
          onClick={() => setActiveModalNode(null)}
        >
          <div
            className="section-card"
            style={{ maxWidth: '480px', width: '100%' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="section-header">
              <h3 id="node-modal-title" style={{ fontSize: '1.2rem', fontWeight: 800 }}>
                {activeModalNode.label}
              </h3>
              <button
                type="button"
                className="btn-dismiss"
                onClick={() => setActiveModalNode(null)}
                aria-label="Close location details dialog"
              >
                ✕
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <p>
                <strong>Type:</strong> <span style={{ textTransform: 'capitalize' }}>{activeModalNode.type}</span>
              </p>
              <p>
                <strong>Floor:</strong> {activeModalNode.floorId}
              </p>
              <p>
                <strong>Tactile / Audio Landmark:</strong> {activeModalNode.landmarkInfo}
              </p>
              <p>
                <strong>Accessibility:</strong>{' '}
                {activeModalNode.accessible ? 'Wheelchair Accessible (Step-free)' : 'Stairs present'}
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setAsStart(activeModalNode.id)}
              >
                Set as Starting Point
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setAsDestination(activeModalNode.id)}
              >
                Set as Destination
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
