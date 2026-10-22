import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { QrCode, CheckCircle2, XCircle, ShieldCheck } from 'lucide-react';
import { LiveQrScanner } from './LiveQrScanner';

export function QrCheckpointPanel() {
  const { processQrCheckpoint, checkpointStatus } = useApp();

  const [inputPayload, setInputPayload] = useState('INDOOR_NAV:BUILDING_DEMO:FLOOR_1:ENTRANCE_MAIN');
  const [lastResult, setLastResult] = useState(null);

  const samplePayloads = [
    { label: 'Entrance Checkpoint', code: 'INDOOR_NAV:BUILDING_DEMO:FLOOR_1:ENTRANCE_MAIN', type: 'valid' },
    { label: 'Room 101 Checkpoint', code: 'INDOOR_NAV:BUILDING_DEMO:FLOOR_1:ROOM_101', type: 'valid' },
    { label: 'Central Junction Checkpoint', code: 'INDOOR_NAV:BUILDING_DEMO:FLOOR_1:JUNCTION_1', type: 'valid' },
    { label: 'Floor 2 Room 201', code: 'INDOOR_NAV:BUILDING_DEMO:FLOOR_2:ROOM_201', type: 'valid' },
    { label: 'Invalid Building (Test)', code: 'INDOOR_NAV:OTHER_CAMPUS:FLOOR_1:ENTRANCE_MAIN', type: 'invalid' },
    { label: 'Invalid Floor (Test)', code: 'INDOOR_NAV:BUILDING_DEMO:FLOOR_99:ENTRANCE_MAIN', type: 'invalid' },
    { label: 'Unknown Location (Test)', code: 'INDOOR_NAV:BUILDING_DEMO:FLOOR_1:SECRET_ROOM_404', type: 'invalid' },
    { label: 'Malformed String (Test)', code: 'HTTP://MALFORMED_URL_OR_TEXT', type: 'invalid' },
  ];

  const handleValidate = (e) => {
    e.preventDefault();
    const result = processQrCheckpoint(inputPayload, true);
    setLastResult(result);
  };

  const handleSelectSample = (sampleCode) => {
    setInputPayload(sampleCode);
    const result = processQrCheckpoint(sampleCode, true);
    setLastResult(result);
  };

  return (
    <section className="section-card" aria-labelledby="qr-checkpoint-heading">
      <div className="section-header">
        <h2 id="qr-checkpoint-heading">
          <QrCode size={22} aria-hidden="true" />
          QR Checkpoint Scanner & Route Recalculator
        </h2>
        <span className="phase-notice-badge">Live Scanning & Recalculation</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {/* Specification & Security Notice */}
        <div
          role="note"
          style={{
            padding: '0.75rem 1rem',
            backgroundColor: 'var(--bg-surface-elevated)',
            borderLeft: '4px solid var(--accent-accessible)',
            borderRadius: 'var(--border-radius-sm)',
            fontSize: '0.9rem',
          }}
        >
          <strong>Checkpoint Specification: </strong>
          Standard format: <code>INDOOR_NAV:&lt;BUILDING&gt;:&lt;FLOOR&gt;:&lt;LOCATION&gt;</code>.
          <br />
          <strong>Strict Safety Rule: </strong>
          Scanning a checkpoint verifies your current location and automatically recalculates
          the remaining route to your destination. Invalid checkpoints are rejected and will{' '}
          <em>never</em> alter navigation state.
        </div>

        {/* Live Camera Scanner */}
        <LiveQrScanner />

        {/* Payload Form for Manual Fallback */}
        <form onSubmit={handleValidate} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <label htmlFor="qr-payload-input">
            <strong>Manual QR Payload Testing & Fallback:</strong>
          </label>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <input
              id="qr-payload-input"
              type="text"
              value={inputPayload}
              onChange={(e) => setInputPayload(e.target.value)}
              placeholder="e.g. INDOOR_NAV:BUILDING_DEMO:FLOOR_1:ENTRANCE_MAIN"
              style={{ flex: 1, minWidth: '260px' }}
            />
            <button type="submit" className="btn btn-primary">
              <ShieldCheck size={18} aria-hidden="true" />
              <span>Validate Checkpoint</span>
            </button>
          </div>
        </form>

        {/* Quick Sample Checkpoint Buttons */}
        <div>
          <span style={{ fontWeight: 700, fontSize: '0.9rem', display: 'block', marginBottom: '0.5rem' }}>
            Quick Test Checkpoint Payloads:
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {samplePayloads.map((sample, idx) => (
              <button
                key={idx}
                type="button"
                className="btn btn-secondary"
                style={{
                  fontSize: '0.82rem',
                  padding: '0.4rem 0.75rem',
                  minHeight: '38px',
                  borderColor: sample.type === 'valid' ? 'var(--border-prominent)' : 'var(--accent-warning)',
                }}
                onClick={() => handleSelectSample(sample.code)}
                aria-label={`Test ${sample.label}`}
              >
                {sample.type === 'valid' ? '✓ ' : '⚠️ '}
                {sample.label}
              </button>
            ))}
          </div>
        </div>

        {/* Validation Result Display */}
        {(lastResult || checkpointStatus.state !== 'idle') && (
          <div
            role="region"
            aria-live="assertive"
            style={{
              padding: '1rem',
              borderRadius: 'var(--border-radius-md)',
              border: `2px solid ${
                (lastResult?.success ?? checkpointStatus.state === 'valid')
                  ? 'var(--accent-accessible)'
                  : 'var(--accent-danger)'
              }`,
              backgroundColor: (lastResult?.success ?? checkpointStatus.state === 'valid')
                ? 'var(--accent-accessible-bg)'
                : 'var(--accent-danger-bg)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              {(lastResult?.success ?? checkpointStatus.state === 'valid') ? (
                <CheckCircle2 size={24} color="var(--accent-accessible)" aria-hidden="true" />
              ) : (
                <XCircle size={24} color="var(--accent-danger)" aria-hidden="true" />
              )}
              <h3 style={{ fontSize: '1.1rem', fontWeight: 800 }}>
                {(lastResult?.success ?? checkpointStatus.state === 'valid')
                  ? 'Checkpoint Validated & Route Recalculated'
                  : 'Checkpoint Rejected'}
              </h3>
            </div>

            {(lastResult?.success ?? checkpointStatus.state === 'valid') ? (
              <div style={{ fontSize: '0.9rem', lineHeight: '1.5' }}>
                <p>
                  <strong>Checkpoint Status:</strong> {checkpointStatus.message}
                </p>
                {checkpointStatus.data && (
                  <>
                    <p>
                      <strong>Facility:</strong> {checkpointStatus.data.buildingName} ({checkpointStatus.data.buildingId})
                    </p>
                    <p>
                      <strong>Floor & Location:</strong> {checkpointStatus.data.floorName} — {checkpointStatus.data.locationLabel}
                    </p>
                    <p>
                      <strong>Sensory Landmark:</strong> {checkpointStatus.data.landmarkInfo}
                    </p>
                  </>
                )}
                <p style={{ marginTop: '0.35rem', color: 'var(--accent-accessible)', fontWeight: 700 }}>
                  ✓ Position updated and remaining path dynamically recalculated to destination.
                </p>
              </div>
            ) : (
              <div style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                <p>
                  <strong>Error Reason:</strong> {lastResult?.error || checkpointStatus.message}
                </p>
                <p style={{ marginTop: '0.35rem', fontStyle: 'italic' }}>
                  Navigation state unchanged. Your position was not altered.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
