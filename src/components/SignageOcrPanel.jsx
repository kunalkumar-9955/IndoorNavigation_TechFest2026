import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { FileText, Volume2, Sparkles, AlertCircle } from 'lucide-react';
import { KNOWN_SIGNAGE_PATTERNS } from '../utils/signageOcr';
import { triggerHapticFeedback, HAPTIC_PATTERNS } from '../utils/browserCapabilities';

export function SignageOcrPanel() {
  const { announceVoice, language } = useApp();
  const [recognizedText, setRecognizedText] = useState(null);
  const [activeSignPreset, setActiveSignPreset] = useState(null);

  const handleTestSign = (signItem) => {
    setActiveSignPreset(signItem);
    setRecognizedText(signItem.text);
    triggerHapticFeedback(HAPTIC_PATTERNS.STEP);

    const speechText =
      language === 'hi'
        ? `साइनेज पाठ पहचाना गया: ${signItem.text}। ध्यान दें: ओसीआर सटीकता प्रकाश पर निर्भर करती है।`
        : `Signage text recognized: "${signItem.text}". Note: OCR accuracy varies with lighting and does not verify your physical position.`;

    announceVoice(speechText, true);
  };

  const handleSpeakText = () => {
    if (recognizedText) {
      announceVoice(`Recognized signage text: ${recognizedText}`, true);
    }
  };

  return (
    <div
      className="section-card"
      style={{
        padding: '1.25rem',
        backgroundColor: 'var(--bg-surface-elevated)',
        borderRadius: 'var(--border-radius-md)',
        border: '1px solid var(--border-prominent)',
      }}
    >
      <div className="section-header" style={{ marginBottom: '0.75rem' }}>
        <h3 style={{ fontSize: '1.1rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <FileText size={20} color="var(--accent-accessible)" aria-hidden="true" />
          <span>Indoor Signage & Room Number OCR Reader</span>
        </h3>
        <span className="phase-notice-badge">Optical Signage Reader</span>
      </div>

      <div
        style={{
          padding: '0.75rem 1rem',
          backgroundColor: 'var(--bg-surface)',
          borderLeft: '4px solid var(--accent-warning)',
          borderRadius: 'var(--border-radius-sm)',
          fontSize: '0.85rem',
          marginBottom: '1rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
        }}
      >
        <AlertCircle size={18} color="var(--accent-warning)" aria-hidden="true" />
        <span>
          <strong>Assistive Notice: </strong>
          OCR text recognition is for environmental reading only. It does <strong>NOT</strong> automatically verify your physical location. Always rely on QR checkpoints for navigation tracking.
        </span>
      </div>

      {/* Recognized Text Display & Spoken Button */}
      {recognizedText ? (
        <div
          role="status"
          aria-live="polite"
          style={{
            padding: '1rem',
            backgroundColor: 'var(--bg-surface)',
            border: '2px solid var(--accent-accessible)',
            borderRadius: 'var(--border-radius-sm)',
            marginBottom: '1rem',
          }}
        >
          <div style={{ fontSize: '0.8rem', color: 'var(--accent-accessible)', fontWeight: 800 }}>
            RECOGNIZED SIGNAGE TEXT:
          </div>
          <div style={{ fontSize: '1.2rem', fontWeight: 800, margin: '0.35rem 0' }}>
            "{recognizedText}"
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleSpeakText}
              aria-label="Speak recognized signage text again"
            >
              <Volume2 size={16} aria-hidden="true" style={{ marginRight: '0.35rem' }} />
              <span>Speak Text</span>
            </button>
          </div>
        </div>
      ) : (
        <p style={{ fontStyle: 'italic', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          Select a sample signage card below to test client-side indoor text reading:
        </p>
      )}

      {/* Preset Test Signage Buttons */}
      <div>
        <span style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '0.45rem' }}>
          <Sparkles size={14} aria-hidden="true" style={{ verticalAlign: 'middle', marginRight: '0.35rem' }} />
          Test Indoor Signage Templates:
        </span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
          {KNOWN_SIGNAGE_PATTERNS.slice(0, 5).map((sign, idx) => (
            <button
              key={idx}
              type="button"
              className={`btn ${activeSignPreset?.shortCode === sign.shortCode ? 'btn-primary' : 'btn-secondary'}`}
              style={{ fontSize: '0.8rem', padding: '0.35rem 0.65rem' }}
              onClick={() => handleTestSign(sign)}
              aria-label={`Read sign: ${sign.text}`}
            >
              {sign.shortCode}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
