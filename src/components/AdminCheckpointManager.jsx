import React, { useState, useEffect, useMemo } from 'react';
import QRCode from 'qrcode';
import {
  QrCode,
  Printer,
  Download,
  Search,
  Filter,
  Play,
  MapPin,
  Info,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getAllCheckpoints } from '../utils/qrCheckpoint';

export function AdminCheckpointManager() {
  const { buildingData, processQrCheckpoint } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFloor, setSelectedFloor] = useState('ALL');
  const [qrImages, setQrImages] = useState({});
  const [copiedPayload, setCopiedPayload] = useState(null);
  const [simulatedFeedback, setSimulatedFeedback] = useState(null);

  // Extract all checkpoints from active building model
  const checkpoints = useMemo(() => {
    return getAllCheckpoints(buildingData);
  }, [buildingData]);

  // Generate QR Code data URLs for each checkpoint (High Error Correction 'H' for physical stickers)
  useEffect(() => {
    let isMounted = true;

    async function generateAllQrs() {
      const generated = {};
      for (const cp of checkpoints) {
        try {
          const url = await QRCode.toDataURL(cp.payload, {
            width: 256,
            margin: 2,
            errorCorrectionLevel: 'H',
            color: {
              dark: '#000000',
              light: '#ffffff',
            },
          });
          generated[cp.id] = url;
        } catch (err) {
          console.warn(`Failed to generate QR for ${cp.id}:`, err);
        }
      }
      if (isMounted) {
        setQrImages(generated);
      }
    }

    generateAllQrs();
    return () => {
      isMounted = false;
    };
  }, [checkpoints]);

  // Filtered checkpoints
  const filteredCheckpoints = useMemo(() => {
    return checkpoints.filter((cp) => {
      const matchesFloor = selectedFloor === 'ALL' || cp.floorId === selectedFloor;
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        cp.id.toLowerCase().includes(q) ||
        cp.label.toLowerCase().includes(q) ||
        (cp.landmarkInfo && cp.landmarkInfo.toLowerCase().includes(q));
      return matchesFloor && matchesSearch;
    });
  }, [checkpoints, selectedFloor, searchQuery]);

  // Available floors in building
  const availableFloors = useMemo(() => {
    return buildingData?.floors || [];
  }, [buildingData]);

  // Copy payload to clipboard
  const handleCopyPayload = (payload, id) => {
    navigator.clipboard.writeText(payload);
    setCopiedPayload(id);
    setTimeout(() => setCopiedPayload(null), 2500);
  };

  // Download individual QR as PNG
  const handleDownloadQr = (dataUrl, label, id) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `QR_${id}_${label.replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export full checkpoint directory as JSON
  const handleExportJson = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(checkpoints, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `${buildingData.buildingId}_checkpoints.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Simulate scanning this checkpoint in active navigation
  const handleSimulateScan = (payload, label) => {
    const result = processQrCheckpoint(payload, true);
    setSimulatedFeedback({
      label,
      success: result.success,
      message: result.success
        ? `Successfully dispatched scan for "${label}". Current location and active route updated.`
        : `Scan rejected: ${result.error}`,
    });
    setTimeout(() => setSimulatedFeedback(null), 4000);
  };

  // Trigger browser print dialog for printable sheets
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="admin-checkpoint-manager">
      {/* Printable Sheet Media Style */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-checkpoints-section, #printable-checkpoints-section * {
            visibility: visible;
          }
          #printable-checkpoints-section {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            background: #ffffff !important;
            color: #000000 !important;
            padding: 1cm;
          }
          .no-print {
            display: none !important;
          }
          .checkpoint-card-print {
            page-break-inside: avoid;
            break-inside: avoid;
            border: 2px solid #000000 !important;
            background: #ffffff !important;
            color: #000000 !important;
            padding: 1.2rem !important;
            margin-bottom: 1.5rem !important;
            border-radius: 8px !important;
          }
        }
      `}</style>

      {/* Screen Controls Header (hidden in print) */}
      <div className="no-print">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
          <div>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
              <QrCode size={24} style={{ color: 'var(--primary)' }} />
              QR Checkpoint Registry & Printable Testing Cards
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', margin: '0.25rem 0 0' }}>
              Facility: <strong>{buildingData.buildingName}</strong> ({buildingData.buildingId}) · High-contrast physical tactile stickers
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handlePrint}
              className="btn btn-primary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 0.9rem' }}
              title="Print QR cards formatted for A4 sheet physical mounting"
            >
              <Printer size={18} />
              <span>Print Checkpoint Cards (A4)</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="btn btn-secondary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 0.9rem' }}
              title="Download entire checkpoint directory as JSON"
            >
              <Download size={18} />
              <span>Export JSON</span>
            </button>
          </div>
        </div>

        {/* Physical Mounting & Testing Guidelines */}
        <div
          role="note"
          style={{
            padding: '0.85rem 1rem',
            background: 'var(--bg-surface-elevated)',
            borderLeft: '4px solid var(--accent-accessible)',
            borderRadius: '6px',
            fontSize: '0.85rem',
            marginBottom: '1.25rem',
            lineHeight: 1.5,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, marginBottom: '0.25rem' }}>
            <Info size={16} color="var(--accent-accessible)" />
            <span>Blind & Low-Vision Physical Mounting Standard:</span>
          </div>
          <ul style={{ margin: '0.25rem 0 0 1.25rem', padding: 0 }}>
            <li><strong>Mounting Height:</strong> Position stickers between <strong>1.2m and 1.4m</strong> from the floor, immediately adjacent to door jambs or handrails.</li>
            <li><strong>Error Correction Level:</strong> High (Level H — 30% recovery) enabled so smudged, creased, or partially obscured paper stickers scan reliably.</li>
            <li><strong>Tactile Clue:</strong> Pair each printed QR with a tactile dot or braille embossing to enable finger location before scanning.</li>
          </ul>
        </div>

        {/* Filter and Search Bar */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.75rem',
            alignItems: 'center',
            marginBottom: '1.25rem',
            padding: '0.85rem',
            background: 'var(--bg-surface)',
            borderRadius: '8px',
            border: '1px solid var(--border-subtle)',
          }}
        >
          {/* Search Input */}
          <div style={{ flex: 1, minWidth: '220px', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Search size={18} color="var(--text-muted)" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by room name, node ID, or landmark..."
              style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
              aria-label="Filter checkpoints by keyword"
            />
          </div>

          {/* Floor Selector Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Filter size={16} color="var(--text-muted)" />
            <label htmlFor="checkpoint-floor-filter" style={{ fontSize: '0.85rem', fontWeight: 600 }}>
              Floor:
            </label>
            <select
              id="checkpoint-floor-filter"
              value={selectedFloor}
              onChange={(e) => setSelectedFloor(e.target.value)}
              style={{ padding: '0.45rem 0.75rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
            >
              <option value="ALL">All Floors ({checkpoints.length})</option>
              {availableFloors.map((fl) => (
                <option key={fl.floorId} value={fl.floorId}>
                  {fl.floorName} ({checkpoints.filter((c) => c.floorId === fl.floorId).length})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Simulation Feedback Alert */}
        {simulatedFeedback && (
          <div
            role="alert"
            style={{
              padding: '0.75rem 1rem',
              borderRadius: '6px',
              marginBottom: '1.25rem',
              background: simulatedFeedback.success ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
              border: `1px solid ${simulatedFeedback.success ? '#22c55e' : '#ef4444'}`,
              color: simulatedFeedback.success ? '#4ade80' : '#f87171',
              fontSize: '0.9rem',
              fontWeight: 600,
            }}
          >
            {simulatedFeedback.message}
          </div>
        )}
      </div>

      {/* Checkpoints Grid & Printable Cards Container */}
      <div id="printable-checkpoints-section">
        <div className="printable-header" style={{ display: 'none' }}>
          <h1>{buildingData.buildingName} · Tactical Checkpoint Sheet</h1>
          <p>Mounting Specification: 1.2m–1.4m height · QR Error Correction: Level H</p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
            gap: '1.25rem',
          }}
        >
          {filteredCheckpoints.map((cp) => {
            const qrUrl = qrImages[cp.id];
            const isCopied = copiedPayload === cp.id;

            return (
              <div
                key={cp.id}
                className="card checkpoint-card-print"
                style={{
                  padding: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                  background: 'var(--bg-surface-elevated)',
                  border: '1px solid var(--border-prominent)',
                  borderRadius: '8px',
                }}
              >
                {/* Header: Label & Floor */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                      {cp.label}
                    </h3>
                    <span
                      style={{
                        padding: '0.15rem 0.5rem',
                        borderRadius: '4px',
                        background: 'var(--primary-subtle)',
                        color: 'var(--primary)',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {cp.floorName}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                    ID: <code>{cp.id}</code> · Type: <span style={{ textTransform: 'capitalize' }}>{cp.type}</span>
                  </div>
                </div>

                {/* QR Code Centerpiece */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    padding: '0.75rem',
                    background: '#ffffff',
                    borderRadius: '8px',
                    border: '1px solid rgba(0,0,0,0.1)',
                  }}
                >
                  {qrUrl ? (
                    <img
                      src={qrUrl}
                      alt={`QR Checkpoint for ${cp.label}`}
                      style={{ width: '180px', height: '180px', display: 'block', imageRendering: 'pixelated' }}
                    />
                  ) : (
                    <div style={{ width: '180px', height: '180px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666' }}>
                      Generating QR...
                    </div>
                  )}
                </div>

                {/* Landmark and Mounting Instruction */}
                <div style={{ fontSize: '0.82rem', lineHeight: 1.4 }}>
                  {cp.landmarkInfo && (
                    <div style={{ color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                      <strong>Landmark: </strong> {cp.landmarkInfo}
                    </div>
                  )}
                  <div style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.76rem' }}>
                    *Standard placement: Mount at 1.2m–1.4m height beside door/entry.
                  </div>
                </div>

                {/* Encoded Payload String */}
                <div
                  style={{
                    padding: '0.4rem 0.6rem',
                    background: 'var(--bg-secondary)',
                    borderRadius: '4px',
                    fontSize: '0.74rem',
                    wordBreak: 'break-all',
                    fontFamily: 'monospace',
                    color: 'var(--text-primary)',
                  }}
                >
                  {cp.payload}
                </div>

                {/* Interactive Action Controls (hidden in print) */}
                <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: 'auto', paddingTop: '0.5rem', borderTop: '1px solid var(--border-subtle)' }}>
                  <button
                    type="button"
                    onClick={() => handleSimulateScan(cp.payload, cp.label)}
                    className="btn btn-primary"
                    style={{ flex: 1, minWidth: '120px', padding: '0.35rem 0.6rem', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem' }}
                    title="Simulate scanning this QR code in the app to test navigation updates"
                  >
                    <Play size={14} />
                    <span>Test Scan</span>
                  </button>

                  {qrUrl && (
                    <button
                      type="button"
                      onClick={() => handleDownloadQr(qrUrl, cp.label, cp.id)}
                      className="btn btn-secondary"
                      style={{ padding: '0.35rem 0.6rem', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                      title="Download high-res PNG image"
                    >
                      <Download size={14} />
                      <span>PNG</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleCopyPayload(cp.payload, cp.id)}
                    className="btn btn-secondary"
                    style={{ padding: '0.35rem 0.6rem', fontSize: '0.78rem' }}
                    title="Copy payload string to clipboard"
                  >
                    {isCopied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {filteredCheckpoints.length === 0 && (
          <div className="card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            <MapPin size={36} style={{ margin: '0 auto 0.75rem', color: 'var(--text-muted)' }} />
            <h3>No Checkpoints Match Your Filter</h3>
            <p>Try clearing your search query or selecting "All Floors".</p>
          </div>
        )}
      </div>
    </div>
  );
}
