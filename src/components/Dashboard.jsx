import React from 'react';
import { useApp } from '../context/AppContext';
import { NavigationControlHero } from './NavigationControlHero';
import { VoiceAssistantPanel } from './VoiceAssistantPanel';
import { CameraVisionPanel } from './CameraVisionPanel';
import { LocationSelector } from './LocationSelector';
import { RoutePreview } from './RoutePreview';
import { SignageOcrPanel } from './SignageOcrPanel';
import { QrCheckpointPanel } from './QrCheckpointPanel';
import { VoiceGuidancePanel } from './VoiceGuidancePanel';
import { RecentAnnouncementsLog } from './RecentAnnouncementsLog';
import { Wrench } from 'lucide-react';

export function Dashboard() {
  const { language } = useApp();

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '1.5rem',
        width: '100%',
      }}
      role="region"
      aria-label="Dashboard Navigation Overview"
    >
      {/* 1. Full-Width Google Maps-Style Navigation Hero (Active Guidance or Compact Status) */}
      <NavigationControlHero />

      {/* 2. Primary Blind-First Voice Navigation Action & Status */}
      <div style={{ width: '100%' }}>
        <VoiceAssistantPanel />
      </div>

      {/* 3. Accessible Destination & Location Selection Fallback (For noisy rooms or manual control) */}
      <div style={{ width: '100%' }}>
        <LocationSelector />
      </div>

      {/* 4. Developer Diagnostics, Simulation & Testing Suite (Collapsed by default) */}
      <details
        className="advanced-tools-accordion"
        style={{
          width: '100%',
          marginTop: '0.5rem',
          border: '2px solid var(--border-prominent)',
          borderRadius: 'var(--border-radius-md)',
          backgroundColor: 'var(--bg-surface-elevated)',
          padding: '1rem',
        }}
      >
        <summary
          style={{
            cursor: 'pointer',
            fontSize: '1.05rem',
            fontWeight: 700,
            color: 'var(--primary)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem',
            padding: '0.25rem 0',
          }}
        >
          <Wrench size={20} aria-hidden="true" />
          <span>
            {language === 'hi'
              ? 'डेवलपर डायग्नोस्टिक्स, परीक्षण एवं सिमुलेशन उपकरण'
              : 'Developer Diagnostics, Simulation & Testing Tools'}
          </span>
        </summary>

        <div style={{ marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Hardware Camera Vision & Mode Switcher */}
          <CameraVisionPanel />

          <div className="dashboard-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <RoutePreview />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <QrCheckpointPanel />
              <VoiceGuidancePanel />
              <SignageOcrPanel />
              <RecentAnnouncementsLog />
            </div>
          </div>
        </div>
      </details>
    </div>
  );
}
