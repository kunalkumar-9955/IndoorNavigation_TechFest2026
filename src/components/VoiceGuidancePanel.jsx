import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Volume2, Play, CheckCircle, AlertCircle } from 'lucide-react';

export function VoiceGuidancePanel() {
  const {
    voiceStatus,
    announceVoice,
    audioEngineStatus,
    activateAndTestAudio,
    voiceRate,
    setVoiceRate,
    voiceVolume,
    setVoiceVolume,
  } = useApp();

  const [testText, setTestText] = useState('In 10 meters, approaching Central Lobby Junction. Tactile paving straight ahead.');

  const handleSpeak = (e) => {
    e.preventDefault();
    if (testText.trim()) {
      announceVoice(testText.trim());
    }
  };

  return (
    <section className="section-card" aria-labelledby="voice-guidance-heading">
      <div className="section-header">
        <h2 id="voice-guidance-heading">
          <Volume2 size={22} aria-hidden="true" />
          Voice Guidance Status & Audio Controls
        </h2>
        <span className="phase-notice-badge">Audio Accessibility Engine</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {/* Truthful Audio Pipeline Status */}
        <div
          style={{
            padding: '0.85rem 1rem',
            backgroundColor:
              audioEngineStatus === 'speaking'
                ? 'var(--accent-primary-bg, rgba(0, 230, 118, 0.1))'
                : audioEngineStatus === 'ready'
                ? 'var(--accent-accessible-bg)'
                : audioEngineStatus === 'failed'
                ? 'var(--accent-danger-bg)'
                : 'var(--bg-surface-elevated)',
            border: `2px solid ${
              audioEngineStatus === 'speaking'
                ? 'var(--accent-primary)'
                : audioEngineStatus === 'ready'
                ? 'var(--accent-accessible)'
                : audioEngineStatus === 'failed'
                ? 'var(--accent-danger)'
                : 'var(--border-subtle)'
            }`,
            borderRadius: 'var(--border-radius-sm)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {audioEngineStatus === 'ready' || audioEngineStatus === 'speaking' ? (
              <CheckCircle size={22} color="var(--accent-accessible)" aria-hidden="true" />
            ) : (
              <AlertCircle
                size={22}
                color={audioEngineStatus === 'failed' ? 'var(--accent-danger)' : 'var(--accent-warning)'}
                aria-hidden="true"
              />
            )}
            <div>
              <strong>Audio Engine Status: </strong>
              <span style={{ textTransform: 'uppercase', fontWeight: 700 }}>
                {audioEngineStatus}
              </span>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                {audioEngineStatus === 'speaking'
                  ? 'Active speech synthesis in progress.'
                  : audioEngineStatus === 'ready'
                  ? 'Centralized Audio Service ready (Android Native / Web Speech).'
                  : audioEngineStatus === 'uninitialized'
                  ? 'Tap activate button below to unlock audio output.'
                  : audioEngineStatus === 'paused'
                  ? 'Audio output is paused.'
                  : 'Audio synthesis unavailable in current context.'}
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={activateAndTestAudio}
            style={{ fontSize: '0.85rem', padding: '0.4rem 0.8rem' }}
          >
            <Volume2 size={16} aria-hidden="true" />
            <span>Verify Audio Output</span>
          </button>
        </div>

        {/* Last Audio Announcement Record */}
        <div
          role="region"
          aria-live="polite"
          style={{
            padding: '0.75rem 1rem',
            backgroundColor: 'var(--bg-surface-elevated)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--border-radius-sm)',
          }}
        >
          <div style={{ fontSize: '0.8rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700 }}>
            Active Screen-Reader / Speech Buffer
          </div>
          <p style={{ marginTop: '0.25rem', color: 'var(--text-primary)', fontStyle: 'italic' }}>
            "{voiceStatus.lastAnnouncement}"
          </p>
        </div>

        {/* Speech Test Box */}
        <form onSubmit={handleSpeak} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <label htmlFor="test-speech-input">
            <strong>Sample Navigation Voice Prompt:</strong>
          </label>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <input
              id="test-speech-input"
              type="text"
              value={testText}
              onChange={(e) => setTestText(e.target.value)}
              placeholder="Enter text to speak..."
              style={{ flex: 1, minWidth: '220px' }}
            />
            <button type="submit" className="btn btn-primary">
              <Play size={18} aria-hidden="true" />
              <span>Test Audio</span>
            </button>
          </div>
        </form>

        {/* Quick Rate & Volume Sliders */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div>
            <label htmlFor="voice-rate-slider">
              Speech Speed Rate: <strong>{voiceRate}x</strong>
            </label>
            <input
              id="voice-rate-slider"
              type="range"
              min="0.7"
              max="1.6"
              step="0.1"
              value={voiceRate}
              onChange={(e) => setVoiceRate(parseFloat(e.target.value))}
              style={{ width: '100%', height: '36px' }}
            />
          </div>
          <div>
            <label htmlFor="voice-volume-slider">
              Volume Level: <strong>{Math.round(voiceVolume * 100)}%</strong>
            </label>
            <input
              id="voice-volume-slider"
              type="range"
              min="0.1"
              max="1.0"
              step="0.1"
              value={voiceVolume}
              onChange={(e) => setVoiceVolume(parseFloat(e.target.value))}
              style={{ width: '100%', height: '36px' }}
            />
          </div>
        </div>

        {/* Phase 2 Note */}
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          <strong>Phase 2 Voice Roadmap:</strong> Automatic speech cues (e.g., "turn left in 5 meters",
          "doorway on your right", "hazard warning: stairs ahead") will be generated sequentially
          from the calculated path in Phase 2.
        </p>
      </div>
    </section>
  );
}
