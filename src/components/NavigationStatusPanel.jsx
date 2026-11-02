import React from 'react';
import { useApp } from '../context/AppContext';
import { NAVIGATION_STATES } from '../context/navigationStates';
import { Building2, Navigation, Target, Accessibility, QrCode, Activity, Sparkles } from 'lucide-react';

export function NavigationStatusPanel() {
  const {
    buildingData,
    selectedFloorId,
    originalStartLocation,
    currentCheckpointLocation,
    destinationLocation,
    preferAccessible,
    navigationState,
    currentStepIndex,
    routeInstructions,
    language,
    activeUpdateData,
    setActiveUpdateData,
  } = useApp();

  const activeFloor = (buildingData?.floors || []).find((f) => f.floorId === selectedFloorId);
  const totalSteps = routeInstructions?.steps?.length || 0;

  // Format lifecycle state for user display
  const getLifecycleBadge = () => {
    switch (navigationState) {
      case NAVIGATION_STATES.NAVIGATING:
        return {
          label: language === 'hi'
            ? `मार्गदर्शन सक्रिय • कदम ${currentStepIndex + 1} / ${totalSteps}`
            : `Navigating • Step ${currentStepIndex + 1} of ${totalSteps}`,
          sub: language === 'hi' ? 'वॉइस मार्गदर्शन जारी' : 'Voice guidance in progress',
          color: 'var(--primary)',
          bg: 'var(--accent-info-bg)',
        };
      case NAVIGATION_STATES.CHECKPOINT_VERIFIED:
        return {
          label: language === 'hi'
            ? 'चेकपॉइंट सत्यापित • मार्ग अपडेट'
            : 'Checkpoint Verified • Route Updated',
          sub: language === 'hi' ? 'क्यूआर चेकपॉइंट पर स्थिति सत्यापित' : 'Position verified at QR checkpoint',
          color: 'var(--accent-accessible)',
          bg: 'var(--accent-accessible-bg)',
        };
      case NAVIGATION_STATES.PAUSED:
        return {
          label: language === 'hi' ? 'मार्गदर्शन रुका हुआ (Guidance Paused)' : 'Guidance Paused',
          sub: language === 'hi' ? 'जारी रखने के लिए फिर से शुरू करें' : 'Press resume to continue directions',
          color: 'var(--accent-warning)',
          bg: 'var(--accent-warning-bg)',
        };
      case NAVIGATION_STATES.DESTINATION_REACHED:
        return {
          label: language === 'hi' ? '🎉 गंतव्य पहुँच गए' : '🎉 Destination Reached',
          sub: language === 'hi' ? 'आप अपने गंतव्य पर पहुँच चुके हैं' : 'You have arrived at your destination',
          color: 'var(--accent-accessible)',
          bg: 'var(--accent-accessible-bg)',
        };
      case NAVIGATION_STATES.ROUTE_READY:
        return {
          label: language === 'hi' ? 'मार्ग तैयार है (Route Calculated & Ready)' : 'Route Calculated & Ready',
          sub: language === 'hi' ? 'शुरू करने के लिए वॉइस मार्गदर्शन दबाएं' : 'Press Start Voice Guidance to begin',
          color: 'var(--primary)',
          bg: 'var(--accent-info-bg)',
        };
      case NAVIGATION_STATES.STOPPED:
        return {
          label: language === 'hi' ? 'सत्र समाप्त (Navigation Stopped)' : 'Session Stopped',
          sub: language === 'hi' ? 'पुनः आरंभ करने के लिए मार्गदर्शन चुनें' : 'Select Start Guidance to restart',
          color: 'var(--text-muted)',
          bg: 'var(--bg-surface-elevated)',
        };
      case NAVIGATION_STATES.ERROR:
        return {
          label: language === 'hi' ? 'मार्ग त्रुटि / अप्राप्य' : 'Route Error / Unreachable',
          sub: language === 'hi' ? 'पहुंच बाधाओं की जांच करें' : 'Check accessibility constraints',
          color: 'var(--accent-danger)',
          bg: 'var(--accent-danger-bg)',
        };
      case NAVIGATION_STATES.NO_ROUTE:
      default:
        return {
          label: language === 'hi' ? 'स्थान चयन की प्रतीक्षा' : 'Awaiting Selections',
          sub: language === 'hi' ? 'प्रस्थान और गंतव्य चुनें' : 'Choose start point and destination',
          color: 'var(--text-muted)',
          bg: 'var(--bg-surface-elevated)',
        };
    }
  };

  const statusInfo = getLifecycleBadge();

  return (
    <section className="status-panel compact-mobile-bar" aria-label="Current Navigation Status" role="region">
      {/* App Update Available Notification Bar */}
      {activeUpdateData?.updateAvailable && (
        <div
          className="update-banner-card"
          style={{
            gridColumn: '1 / -1',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'linear-gradient(135deg, rgba(37, 99, 235, 0.2), rgba(16, 185, 129, 0.15))',
            border: '2px solid var(--primary)',
            borderRadius: '12px',
            padding: '12px 16px',
            marginBottom: '4px',
            flexWrap: 'wrap',
            gap: '8px',
          }}
          role="alert"
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Sparkles size={22} color="var(--primary)" />
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-main)' }}>
                {language === 'hi' ? '🚀 नया ऐप अपडेट उपलब्ध है!' : '🚀 New App Update Available!'}
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {activeUpdateData.latestRelease?.versionName || 'v1.1.0'} •{' '}
                {language === 'hi' ? 'सुधार और नई सुविधाएं' : 'Latest features & performance fixes'}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ fontWeight: 700, padding: '8px 16px', borderRadius: '8px', cursor: 'pointer' }}
            onClick={() => setActiveUpdateData({ ...activeUpdateData })}
            aria-label={language === 'hi' ? 'अभी ऐप अपडेट करें' : 'Update application now'}
          >
            {language === 'hi' ? 'अभी अपडेट करें' : 'Update Now'}
          </button>
        </div>
      )}

      {/* 1. Facility & Floor */}
      <div className="status-card">
        <span className="status-card-header">
          <Building2 size={16} aria-hidden="true" />
          Building & Floor
        </span>
        <span className="status-card-value">
          {activeFloor ? activeFloor.floorName : selectedFloorId}
        </span>
        <span className="status-card-sub">{buildingData?.buildingName} (Sample Data)</span>
      </div>

      {/* 2. Departure Origin */}
      <div className="status-card">
        <span className="status-card-header">
          <Navigation size={16} aria-hidden="true" />
          Start Location (Initial Departure)
        </span>
        <span className="status-card-value">
          {originalStartLocation ? originalStartLocation.label : 'None Selected'}
        </span>
        <span className="status-card-sub">
          {originalStartLocation
            ? `Floor: ${originalStartLocation.floorId} • Type: ${originalStartLocation.type}`
            : 'Please choose departure'}
        </span>
      </div>

      {/* 3. Current Verified Checkpoint */}
      <div className="status-card">
        <span className="status-card-header">
          <QrCode size={16} aria-hidden="true" />
          Current Verified Checkpoint
        </span>
        <span className="status-card-value">
          {currentCheckpointLocation ? currentCheckpointLocation.label : 'Awaiting Checkpoint Scan'}
        </span>
        <span className="status-card-sub">
          {currentCheckpointLocation
            ? `Floor: ${currentCheckpointLocation.floorId} • Verified position`
            : 'Scan a QR code to verify location'}
        </span>
      </div>

      {/* 4. Target Destination */}
      <div className="status-card">
        <span className="status-card-header">
          <Target size={16} aria-hidden="true" />
          Target Destination
        </span>
        <span className="status-card-value">
          {destinationLocation ? destinationLocation.label : 'None Selected'}
        </span>
        <span className="status-card-sub">
          {destinationLocation
            ? `Floor: ${destinationLocation.floorId} • Type: ${destinationLocation.type}`
            : 'Please choose destination'}
        </span>
      </div>

      {/* 5. Navigation Lifecycle State */}
      <div className="status-card" style={{ borderColor: statusInfo.color }}>
        <span className="status-card-header">
          <Activity size={16} aria-hidden="true" />
          Navigation Session Lifecycle
        </span>
        <span className="status-card-value" style={{ color: statusInfo.color }}>
          {statusInfo.label}
        </span>
        <span className="status-card-sub">{statusInfo.sub}</span>
      </div>

      {/* 6. Accessibility Profile */}
      <div className="status-card">
        <span className="status-card-header">
          <Accessibility size={16} aria-hidden="true" />
          Accessibility Profile
        </span>
        <span className="status-card-value">
          {preferAccessible ? 'Wheelchair Step-Free' : 'Standard Navigable'}
        </span>
        <span className="status-card-sub">
          {preferAccessible ? 'Stairs avoided, elevator enforced' : 'Allows stairs and standard paths'}
        </span>
      </div>
    </section>
  );
}
