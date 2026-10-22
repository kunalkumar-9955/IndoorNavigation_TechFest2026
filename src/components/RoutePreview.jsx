import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { NAVIGATION_STATES } from '../context/navigationStates';
import {
  Route,
  AlertTriangle,
  Play,
  Square,
  Pause,
  RotateCcw,
  ChevronRight,
  ChevronLeft,
  Compass,
  Accessibility,
  CheckCircle,
} from 'lucide-react';

export function RoutePreview() {
  const {
    routeValidation,
    preferAccessible,
    destinationLocation,
    activeRoute,
    routeInstructions,
    navigationState,
    isNavigating,
    currentStepIndex,
    isVoicePaused,
    startNavigation,
    stopNavigation,
    pauseVoice,
    resumeVoice,
    repeatCurrentInstruction,
    nextStep,
    previousStep,
    formatInstructionText,
  } = useApp();

  const [showAllSteps, setShowAllSteps] = useState(false);

  const steps = routeInstructions?.steps || [];
  const currentStep = steps[currentStepIndex] || steps[0];

  return (
    <section className="section-card" aria-labelledby="route-preview-heading">
      <div className="section-header">
        <h2 id="route-preview-heading">
          <Route size={22} aria-hidden="true" />
          Turn-by-Turn Route Guidance
        </h2>
        <span className="phase-notice-badge">
          {activeRoute?.algorithm === 'astar' ? 'A* Engine' : 'Dijkstra Engine'} •{' '}
          {preferAccessible ? 'Wheelchair Step-Free' : 'Standard'}
        </span>
      </div>

      {navigationState === NAVIGATION_STATES.DESTINATION_REACHED && (
        <div
          role="status"
          aria-live="polite"
          style={{
            padding: '1rem',
            backgroundColor: 'var(--accent-accessible-bg)',
            border: '2px solid var(--accent-accessible)',
            borderRadius: 'var(--border-radius-md)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            marginBottom: '0.5rem',
          }}
        >
          <CheckCircle size={28} color="var(--accent-accessible)" aria-hidden="true" />
          <div>
            <strong style={{ fontSize: '1.1rem', color: 'var(--text-primary)' }}>
              Destination Arrival Confirmed!
            </strong>
            <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              You have reached {destinationLocation?.label}. Navigation session is complete.
            </div>
          </div>
        </div>
      )}

      {routeValidation.isValid && activeRoute?.success && steps.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Route Overview Metrics Bar */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '0.75rem',
            }}
          >
            <div
              style={{
                padding: '0.75rem 1rem',
                backgroundColor: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--border-radius-sm)',
              }}
            >
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
                Total Route Distance
              </div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--primary)' }}>
                {activeRoute.totalDistance} meters
              </div>
            </div>

            <div
              style={{
                padding: '0.75rem 1rem',
                backgroundColor: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--border-radius-sm)',
              }}
            >
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
                Estimated Walk Time
              </div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                ~{Math.max(1, Math.round(routeInstructions.estimatedSeconds / 60))} min ({routeInstructions.estimatedSeconds}s)
              </div>
              <small style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                *Estimated at safe 0.85 m/s pace
              </small>
            </div>

            <div
              style={{
                padding: '0.75rem 1rem',
                backgroundColor: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--border-radius-sm)',
              }}
            >
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
                Routing Profile
              </div>
              <div
                style={{
                  fontSize: '1.1rem',
                  fontWeight: 800,
                  color: preferAccessible ? 'var(--accent-accessible)' : 'var(--text-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <Accessibility size={18} aria-hidden="true" />
                {preferAccessible ? 'Step-Free / Elevator' : 'Standard Navigable'}
              </div>
            </div>
          </div>

          {/* Voice Guidance Control Bar */}
          <div
            role="toolbar"
            aria-label="Navigation Guidance Controls"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.65rem',
              backgroundColor: 'var(--bg-surface-elevated)',
              padding: '0.75rem 1rem',
              borderRadius: 'var(--border-radius-md)',
              border: '2px solid var(--border-prominent)',
            }}
          >
            {!isNavigating ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={startNavigation}
                aria-label="Start Voice Guidance"
              >
                <Play size={18} aria-hidden="true" />
                <span>Start Voice Guidance</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={stopNavigation}
                  style={{ borderColor: 'var(--accent-danger)', color: 'var(--accent-danger)' }}
                  aria-label="Stop Voice Guidance"
                >
                  <Square size={18} aria-hidden="true" />
                  <span>Stop Guidance</span>
                </button>

                {!isVoicePaused ? (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={pauseVoice}
                    aria-label="Pause Voice Announcements"
                  >
                    <Pause size={18} aria-hidden="true" />
                    <span>Pause Voice</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={resumeVoice}
                    aria-label="Resume Voice Announcements"
                  >
                    <Play size={18} aria-hidden="true" />
                    <span>Resume Voice</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              className="btn btn-secondary"
              onClick={repeatCurrentInstruction}
              aria-label="Repeat Current Instruction Aloud"
            >
              <RotateCcw size={18} aria-hidden="true" />
              <span>Repeat Step</span>
            </button>

            {/* Step navigation buttons */}
            <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.4rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={previousStep}
                disabled={currentStepIndex <= 0}
                aria-label="Go to previous route step"
                title="Previous step"
              >
                <ChevronLeft size={18} aria-hidden="true" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={nextStep}
                disabled={currentStepIndex >= steps.length - 1}
                aria-label="Advance to next route step"
                title="Next step"
              >
                <span>Next</span>
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Active Step Card */}
          {currentStep && (
            <div
              role="region"
              aria-live="assertive"
              style={{
                padding: '1.25rem',
                borderRadius: 'var(--border-radius-md)',
                backgroundColor: currentStep.isArrival
                  ? 'var(--accent-accessible-bg)'
                  : 'var(--bg-surface-elevated)',
                border: `2px solid ${
                  currentStep.isArrival ? 'var(--accent-accessible)' : 'var(--primary)'
                }`,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.65rem',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  color: 'var(--text-muted)',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                }}
              >
                <span>
                  {currentStep.isArrival
                    ? '🎉 Final Step: Destination Reached'
                    : `Active Guidance • Step ${currentStep.stepIndex} of ${steps.length}`}
                </span>
                {currentStep.distanceMeters > 0 && (
                  <span>{currentStep.distanceMeters} meters to next point</span>
                )}
              </div>

              <div
                style={{
                  fontSize: '1.3rem',
                  fontWeight: 800,
                  color: 'var(--text-primary)',
                  lineHeight: '1.4',
                }}
              >
                {formatInstructionText ? formatInstructionText(currentStep) : currentStep.instructionText}
              </div>

              {currentStep.landmarkCue && (
                <div
                  style={{
                    fontSize: '0.9rem',
                    color: 'var(--text-secondary)',
                    backgroundColor: 'var(--bg-surface)',
                    padding: '0.5rem 0.75rem',
                    borderRadius: 'var(--border-radius-sm)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <strong>Sensory Landmark: </strong>
                  {currentStep.landmarkCue}
                </div>
              )}
            </div>
          )}

          {/* Ordered Full Step-by-Step List Toggle */}
          <div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowAllSteps(!showAllSteps)}
              aria-expanded={showAllSteps}
              aria-controls="all-steps-list"
              style={{ width: '100%', justifyContent: 'space-between' }}
            >
              <span>
                <strong>Complete Ordered Route Steps</strong> ({steps.length} checkpoints)
              </span>
              <span>{showAllSteps ? '▲ Hide Steps' : '▼ View All Steps'}</span>
            </button>

            {showAllSteps && (
              <ol
                id="all-steps-list"
                style={{
                  listStyle: 'none',
                  padding: 0,
                  marginTop: '0.75rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                }}
              >
                {steps.map((st, idx) => {
                  const isActive = idx === currentStepIndex;
                  return (
                    <li
                      key={idx}
                      style={{
                        padding: '0.75rem 1rem',
                        borderRadius: 'var(--border-radius-sm)',
                        backgroundColor: isActive
                          ? 'var(--accent-info-bg)'
                          : 'var(--bg-surface-elevated)',
                        border: `1px solid ${
                          isActive ? 'var(--primary)' : 'var(--border-subtle)'
                        }`,
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.75rem',
                      }}
                    >
                      <span
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '50%',
                          backgroundColor: isActive ? 'var(--primary)' : 'var(--bg-surface)',
                          color: isActive ? 'var(--primary-contrast)' : 'var(--text-primary)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 800,
                          fontSize: '0.85rem',
                          flexShrink: 0,
                        }}
                      >
                        {st.stepIndex}
                      </span>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                          {formatInstructionText ? formatInstructionText(st) : st.instructionText}
                        </div>
                        {st.landmarkCue && (
                          <div
                            style={{
                              fontSize: '0.82rem',
                              color: 'var(--text-muted)',
                              marginTop: '0.2rem',
                            }}
                          >
                            Cue: {st.landmarkCue}
                          </div>
                        )}
                      </div>
                      {st.distanceMeters > 0 && (
                        <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                          {st.distanceMeters}m
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>
      ) : activeRoute && !activeRoute.success ? (
        <div
          role="alert"
          style={{
            padding: '1.25rem',
            textAlign: 'center',
            backgroundColor: 'var(--accent-danger-bg)',
            borderRadius: 'var(--border-radius-md)',
            border: '2px solid var(--accent-danger)',
          }}
        >
          <AlertTriangle
            size={32}
            color="var(--accent-danger)"
            style={{ margin: '0 auto 0.75rem' }}
            aria-hidden="true"
          />
          <h3 style={{ fontSize: '1.1rem', marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
            Unreachable Route
          </h3>
          <p style={{ color: 'var(--text-primary)', maxWidth: '480px', margin: '0 auto' }}>
            {activeRoute.error}
          </p>
        </div>
      ) : (
        <div
          style={{
            padding: '1.5rem',
            textAlign: 'center',
            backgroundColor: 'var(--bg-surface-elevated)',
            borderRadius: 'var(--border-radius-md)',
            border: '2px dashed var(--border-subtle)',
          }}
        >
          <Compass
            size={32}
            color="var(--text-muted)"
            style={{ margin: '0 auto 0.75rem' }}
            aria-hidden="true"
          />
          <h3 style={{ fontSize: '1.1rem', marginBottom: '0.35rem' }}>Route Calculation Pending</h3>
          <p style={{ color: 'var(--text-secondary)', maxWidth: '420px', margin: '0 auto' }}>
            {routeValidation.error ||
              'Select starting point and destination in the controls to compute the optimal route.'}
          </p>
        </div>
      )}
    </section>
  );
}
