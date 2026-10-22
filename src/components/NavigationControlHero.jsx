import React from 'react';
import { useApp } from '../context/AppContext';
import { NAVIGATION_STATES } from '../context/navigationStates';
import {
  Play,
  Pause,
  RotateCcw,
  Square,
  ChevronRight,
  ChevronLeft,
  MapPin,
  Target,
  Compass,
  CornerUpRight,
  CornerUpLeft,
  ArrowUp,
} from 'lucide-react';
import { triggerHapticFeedback, HAPTIC_PATTERNS } from '../utils/browserCapabilities';

function renderTurnIcon(step) {
  const text = (step?.instructionText || step?.instruction || '').toLowerCase();
  const dir = (step?.turnDirection || '').toLowerCase();
  if (dir.includes('right') || text.includes('turn right') || text.includes('slight right')) {
    return <CornerUpRight size={32} aria-hidden="true" />;
  }
  if (dir.includes('left') || text.includes('turn left') || text.includes('slight left')) {
    return <CornerUpLeft size={32} aria-hidden="true" />;
  }
  return <ArrowUp size={32} aria-hidden="true" />;
}

export function NavigationControlHero() {
  const {
    buildingData,
    selectedFloorId,
    setSelectedFloorId,
    currentCheckpointLocation,
    startLocation,
    destinationLocation,
    navigationState,
    isNavigating,
    currentStepIndex,
    routeInstructions,
    activeRoute,
    startNavigation,
    pauseNavigation,
    resumeNavigation,
    stopNavigation,
    repeatCurrentInstruction,
    nextStep,
    previousStep,
    language,
    announceVoice,
    activeCameraUser,
    navMode,
  } = useApp();

  const totalSteps = routeInstructions?.steps?.length || 0;
  const currentStep = routeInstructions?.steps?.[currentStepIndex];

  const handleStart = () => {
    triggerHapticFeedback(HAPTIC_PATTERNS.STEP);
    startNavigation();
  };

  const handlePause = () => {
    triggerHapticFeedback(HAPTIC_PATTERNS.TAP);
    pauseNavigation();
    announceVoice(
      language === 'hi' ? 'नेविगेशन रोक दिया गया है।' : 'Navigation paused. Say resume navigation to continue.',
      true
    );
  };

  const handleResume = () => {
    triggerHapticFeedback(HAPTIC_PATTERNS.STEP);
    resumeNavigation();
    announceVoice(
      language === 'hi' ? 'नेविगेशन फिर से शुरू किया गया।' : 'Navigation resumed.',
      true
    );
  };

  const handleStop = () => {
    triggerHapticFeedback(HAPTIC_PATTERNS.TAP);
    stopNavigation();
    announceVoice(
      language === 'hi' ? 'नेविगेशन समाप्त किया गया।' : 'Navigation stopped. Route cleared.',
      true
    );
  };

  const handleRepeat = () => {
    triggerHapticFeedback(HAPTIC_PATTERNS.TAP);
    const inst = repeatCurrentInstruction();
    if (inst) announceVoice(inst, true);
  };

  const handleNext = () => {
    if (nextStep) nextStep();
    triggerHapticFeedback(HAPTIC_PATTERNS.STEP);
  };

  const handlePrev = () => {
    if (previousStep) previousStep();
    triggerHapticFeedback(HAPTIC_PATTERNS.STEP);
  };

  // State Badge info
  const getStateBadge = () => {
    switch (navigationState) {
      case NAVIGATION_STATES.NAVIGATING:
        return {
          label: language === 'hi' ? 'मार्गदर्शन सक्रिय' : 'Active Navigation',
          pulseColor: 'var(--accent-accessible)',
          bg: 'var(--accent-accessible-bg)',
          color: 'var(--accent-accessible)',
        };
      case NAVIGATION_STATES.PAUSED:
        return {
          label: language === 'hi' ? 'मार्गदर्शन रुका हुआ' : 'Navigation Paused',
          pulseColor: 'var(--accent-warning)',
          bg: 'var(--accent-warning-bg)',
          color: 'var(--accent-warning)',
        };
      case NAVIGATION_STATES.DESTINATION_REACHED:
        return {
          label: language === 'hi' ? 'गंतव्य पहुँच गए' : 'Destination Arrived',
          pulseColor: 'var(--primary)',
          bg: 'var(--accent-info-bg)',
          color: 'var(--primary)',
        };
      case NAVIGATION_STATES.ROUTE_READY:
        return {
          label: language === 'hi' ? 'मार्ग तैयार है' : 'Route Ready',
          pulseColor: 'var(--primary)',
          bg: 'var(--accent-info-bg)',
          color: 'var(--primary)',
        };
      default:
        return {
          label: language === 'hi' ? 'चयन की प्रतीक्षा' : 'Awaiting Selection',
          pulseColor: 'var(--text-muted)',
          bg: 'var(--bg-surface-elevated)',
          color: 'var(--text-muted)',
        };
    }
  };

  const badge = getStateBadge();

  return (
    <div
      className="hero-nav-card glass-panel"
      role="region"
      aria-label="Navigation Control and Guidance Hero"
      style={{
        borderRadius: 'var(--border-radius-lg)',
        padding: '1.25rem 1.5rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.25rem',
        border: '1px solid var(--border-prominent)',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.25)',
      }}
    >
      {/* 1. Top Metadata Bar: Building, Floor, and Live State Pill */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          borderBottom: '1px solid var(--border-subtle)',
          paddingBottom: '0.85rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div
            style={{
              padding: '0.5rem',
              borderRadius: 'var(--border-radius-sm)',
              background: 'rgba(56, 189, 248, 0.15)',
              color: 'var(--primary)',
              display: 'flex',
            }}
          >
            <Compass size={24} aria-hidden="true" />
          </div>
          <div>
            <span style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--primary)', fontWeight: 700 }}>
              {buildingData?.buildingName || 'Microsoft Engineering Center'}
            </span>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
              {language === 'hi' ? 'नेविगेशन नियंत्रण केंद्र' : 'Navigation Control Center'}
            </h2>
          </div>
        </div>

        {/* Floor Pills and State Badge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          {/* Floor Selector Pills */}
          <div
            role="group"
            aria-label="Select Floor"
            style={{
              display: 'inline-flex',
              padding: '2px',
              borderRadius: '8px',
              background: 'var(--bg-surface-elevated)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            {(buildingData?.floors || []).map((floor) => {
              const isSelected = floor.floorId === selectedFloorId;
              return (
                <button
                  key={floor.floorId}
                  type="button"
                  onClick={() => {
                    setSelectedFloorId(floor.floorId);
                    announceVoice(`Viewing ${floor.floorName}`);
                  }}
                  style={{
                    padding: '0.35rem 0.75rem',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    borderRadius: '6px',
                    border: 'none',
                    cursor: 'pointer',
                    background: isSelected ? 'var(--primary)' : 'transparent',
                    color: isSelected ? 'var(--primary-contrast)' : 'var(--text-secondary)',
                    transition: 'all 0.15s ease',
                  }}
                  aria-pressed={isSelected}
                  aria-label={`Select ${floor.floorName}`}
                >
                  {floor.floorName}
                </button>
              );
            })}
          </div>

          {/* Status Badge with Live Pulsing Dot */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.35rem 0.75rem',
              borderRadius: '20px',
              background: badge.bg,
              color: badge.color,
              fontSize: '0.82rem',
              fontWeight: 700,
              border: `1px solid ${badge.color}`,
            }}
            aria-live="polite"
          >
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: badge.pulseColor,
                boxShadow: `0 0 8px ${badge.pulseColor}`,
              }}
              aria-hidden="true"
            />
            <span>{badge.label}</span>
          </div>

          {/* Navigation Mode Badge (Camera Vision vs Voice-Only) */}
          {navMode && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.35rem 0.75rem',
                borderRadius: '20px',
                background: navMode === 'camera' ? 'rgba(0, 229, 255, 0.12)' : 'rgba(255, 179, 0, 0.12)',
                color: navMode === 'camera' ? 'var(--accent-accessible)' : 'var(--accent-warning)',
                fontSize: '0.82rem',
                fontWeight: 700,
                border: `1px solid ${navMode === 'camera' ? 'var(--accent-accessible)' : 'var(--accent-warning)'}`,
              }}
              aria-label={
                navMode === 'camera'
                  ? (language === 'hi' ? 'कैमरा विज़न मोड सक्रिय' : 'Camera Vision Mode Active')
                  : (language === 'hi' ? 'वॉइस-ओनली मोड (कैमरा बाधा चेतावनी बंद)' : 'Voice-Only Mode (No Camera Warnings)')
              }
            >
              <span>
                {navMode === 'camera'
                  ? (language === 'hi' ? '📷 कैमरा विज़न' : '📷 Camera Vision')
                  : (language === 'hi' ? '🎙️ सिर्फ वॉइस' : '🎙️ Voice Only')}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 2. Location Checkpoint & Destination Status Bar */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '1rem',
        }}
      >
        {/* Verified Position */}
        <div
          style={{
            padding: '0.75rem 1rem',
            borderRadius: 'var(--border-radius-md)',
            background: 'var(--bg-surface-elevated)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
          }}
        >
          <div
            style={{
              padding: '0.5rem',
              borderRadius: 'var(--border-radius-sm)',
              background: currentCheckpointLocation ? 'var(--accent-accessible-bg)' : 'rgba(255,255,255,0.05)',
              color: currentCheckpointLocation ? 'var(--accent-accessible)' : 'var(--text-muted)',
              display: 'flex',
            }}
          >
            <MapPin size={20} aria-hidden="true" />
          </div>
          <div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>
              {language === 'hi' ? 'वर्तमान सत्यापित स्थिति' : 'Last Verified Position'}
            </span>
            <strong style={{ fontSize: '0.95rem', color: 'var(--text-primary)' }}>
              {currentCheckpointLocation?.label || startLocation?.label || 'Main Entrance (Floor 1)'}
            </strong>
          </div>
        </div>

        {/* Selected Destination */}
        <div
          style={{
            padding: '0.75rem 1rem',
            borderRadius: 'var(--border-radius-md)',
            background: 'var(--bg-surface-elevated)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
          }}
        >
          <div
            style={{
              padding: '0.5rem',
              borderRadius: 'var(--border-radius-sm)',
              background: destinationLocation ? 'var(--accent-info-bg)' : 'rgba(255,255,255,0.05)',
              color: destinationLocation ? 'var(--primary)' : 'var(--text-muted)',
              display: 'flex',
            }}
          >
            <Target size={20} aria-hidden="true" />
          </div>
          <div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>
              {language === 'hi' ? 'चयनित गंतव्य' : 'Selected Destination'}
            </span>
            <strong style={{ fontSize: '0.95rem', color: 'var(--text-primary)' }}>
              {destinationLocation?.label || (language === 'hi' ? 'कोई गंतव्य चयनित नहीं' : 'No destination selected')}
            </strong>
            {activeRoute?.totalDistance && (
              <span style={{ fontSize: '0.75rem', color: 'var(--primary)', marginLeft: '0.4rem', fontWeight: 700 }}>
                (~{Math.round(activeRoute.totalDistance)}m)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 3. Active Turn-by-Turn Guidance Hero Card */}
      {isNavigating && currentStep ? (
        <div
          style={{
            padding: '1.25rem',
            borderRadius: 'var(--border-radius-md)',
            background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.12), rgba(30, 41, 66, 0.6))',
            border: '2px solid var(--primary)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '1rem',
            boxShadow: '0 4px 20px rgba(56, 189, 248, 0.15)',
          }}
          role="region"
          aria-label="Active Turn Direction"
          aria-live="assertive"
        >
          <div
            style={{
              padding: '0.75rem',
              borderRadius: 'var(--border-radius-md)',
              background: 'var(--primary)',
              color: 'var(--primary-contrast)',
              display: 'flex',
              flexShrink: 0,
            }}
          >
            {renderTurnIcon(currentStep)}
          </div>

          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.35rem' }}>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  padding: '0.2rem 0.55rem',
                  borderRadius: '4px',
                  background: 'var(--primary)',
                  color: 'var(--primary-contrast)',
                  textTransform: 'uppercase',
                }}
              >
                Step {currentStepIndex + 1} of {totalSteps}
              </span>
              {currentStep.distanceMeters > 0 && (
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Distance: {currentStep.distanceMeters}m
                </span>
              )}
            </div>

            <div
              style={{
                fontSize: '1.18rem',
                fontWeight: 800,
                color: 'var(--text-primary)',
                lineHeight: 1.4,
              }}
            >
              {currentStep.instructionText || currentStep.instruction}
            </div>

            {currentStep.landmarkCue && (
              <div style={{ marginTop: '0.4rem', fontSize: '0.85rem', color: 'var(--accent-warning)', fontWeight: 600 }}>
                💡 Landmark cue: {currentStep.landmarkCue}
              </div>
            )}

            {/* Google Maps Style Upcoming Turn / Maneuver Cue */}
            {(() => {
              const nextStep = routeInstructions?.steps?.[currentStepIndex + 1];
              if (!nextStep) return null;
              const dir = (nextStep.turnDirection || '').toLowerCase();
              const text = (nextStep.instructionText || '').toLowerCase();
              if (dir.includes('right') || text.includes('right')) {
                return (
                  <div style={{ marginTop: '0.45rem', padding: '0.35rem 0.65rem', borderRadius: '4px', background: 'rgba(56, 189, 248, 0.15)', color: 'var(--primary)', fontSize: '0.88rem', fontWeight: 700 }}>
                    {language === 'hi'
                      ? 'आगे एक मोड़ आ रहा है: दायें मुड़ने के लिए तैयार रहें।'
                      : 'A junction is approaching: Prepare to turn right.'}
                  </div>
                );
              }
              if (dir.includes('left') || text.includes('left')) {
                return (
                  <div style={{ marginTop: '0.45rem', padding: '0.35rem 0.65rem', borderRadius: '4px', background: 'rgba(56, 189, 248, 0.15)', color: 'var(--primary)', fontSize: '0.88rem', fontWeight: 700 }}>
                    {language === 'hi'
                      ? 'आगे एक मोड़ आ रहा है: बाएं मुड़ने के लिए तैयार रहें।'
                      : 'A junction is approaching: Prepare to turn left.'}
                  </div>
                );
              }
              return null;
            })()}

            {/* Camera Vision Safety Status during Active Guidance */}
            <div style={{ marginTop: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: activeCameraUser === 'vision' ? 'var(--accent-accessible)' : 'var(--text-muted)' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: activeCameraUser === 'vision' ? 'var(--accent-accessible)' : 'var(--text-muted)' }} />
                <strong>
                  {activeCameraUser === 'vision'
                    ? (language === 'hi' ? 'कैमरा विज़न सक्रिय (बाधा निगरानी जारी)' : 'AI Camera Vision: Active (Monitoring Pathway)')
                    : (language === 'hi' ? 'कैमरा विज़न स्टैंडबाय' : 'Camera Vision: Standby')}
                </strong>
              </span>
            </div>
          </div>
        </div>
      ) : null}

      {/* 4. Primary Tactile Navigation Buttons Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.75rem',
          alignItems: 'center',
        }}
      >
        {!isNavigating ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleStart}
            disabled={!destinationLocation}
            style={{
              minHeight: '48px',
              padding: '0.75rem 1.5rem',
              fontSize: '1.05rem',
              fontWeight: 800,
              background: destinationLocation ? 'var(--accent-accessible)' : undefined,
              borderColor: destinationLocation ? 'var(--accent-accessible)' : undefined,
              boxShadow: destinationLocation ? '0 0 16px rgba(34, 197, 94, 0.35)' : undefined,
            }}
            aria-label="Start navigation route"
          >
            <Play size={20} aria-hidden="true" fill="currentColor" />
            <span>{language === 'hi' ? 'नेविगेशन शुरू करें' : 'Start Navigation'}</span>
          </button>
        ) : (
          <>
            {navigationState === NAVIGATION_STATES.PAUSED ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleResume}
                style={{
                  minHeight: '48px',
                  padding: '0.75rem 1.35rem',
                  fontWeight: 800,
                  background: 'var(--accent-accessible)',
                  borderColor: 'var(--accent-accessible)',
                }}
                aria-label="Resume Voice Navigation"
              >
                <Play size={20} aria-hidden="true" fill="currentColor" />
                <span>{language === 'hi' ? 'जारी रखें' : 'Resume'}</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handlePause}
                style={{
                  minHeight: '48px',
                  padding: '0.75rem 1.35rem',
                  fontWeight: 800,
                  borderColor: 'var(--accent-warning)',
                  color: 'var(--accent-warning)',
                }}
                aria-label="Pause Voice Navigation"
              >
                <Pause size={20} aria-hidden="true" />
                <span>{language === 'hi' ? 'रोकें' : 'Pause'}</span>
              </button>
            )}

            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleStop}
              style={{
                minHeight: '48px',
                padding: '0.75rem 1.35rem',
                fontWeight: 800,
                borderColor: 'var(--accent-danger)',
                color: 'var(--accent-danger)',
              }}
              aria-label="Stop Navigation Session"
            >
              <Square size={20} aria-hidden="true" fill="currentColor" />
              <span>{language === 'hi' ? 'समाप्त करें' : 'Stop'}</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleRepeat}
              style={{ minHeight: '48px', padding: '0.75rem 1.25rem' }}
              aria-label="Repeat current navigation direction"
              title="Repeat current instruction"
            >
              <RotateCcw size={18} aria-hidden="true" />
              <span>{language === 'hi' ? 'दोहराएं' : 'Repeat'}</span>
            </button>

            {/* Step Advancement Buttons */}
            <div style={{ display: 'inline-flex', gap: '0.5rem', marginLeft: 'auto' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handlePrev}
                disabled={currentStepIndex <= 0}
                style={{ minHeight: '44px', padding: '0.5rem 0.85rem' }}
                aria-label="Previous navigation step"
                title="Go to previous step"
              >
                <ChevronLeft size={18} aria-hidden="true" />
                <span style={{ display: 'none' }}>Prev</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleNext}
                disabled={currentStepIndex >= totalSteps - 1}
                style={{ minHeight: '44px', padding: '0.5rem 0.85rem' }}
                aria-label="Next navigation step"
                title="Advance to next step"
              >
                <ChevronRight size={18} aria-hidden="true" />
                <span style={{ display: 'none' }}>Next</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
