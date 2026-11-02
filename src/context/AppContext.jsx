import React, { createContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { SAMPLE_BUILDING } from '../data/sampleBuilding';
import { validateMapData, validateRouteEndpoints, getLocationById } from '../utils/mapValidator';
import { validateQrCheckpoint } from '../utils/qrCheckpoint';
import { storage, STORAGE_KEYS } from '../utils/storage';
import { checkBrowserCapabilities } from '../utils/browserCapabilities';
import {
  speak,
  cancelSpeech,
  pauseSpeech,
  resumeSpeech,
  initializeAudio,
  testAudioAnnouncement,
  getAudioStatus,
  addAudioStatusListener,
  SPEECH_PRIORITY,
} from '../services/speechService';
import { findShortestPath } from '../utils/pathfinding';
import { generateRouteInstructions } from '../utils/pathInstructions';
import { t, formatInstructionText } from '../utils/i18n';
import { updateService } from '../services/updateService';

import { NAVIGATION_STATES } from './navigationStates';

const AppContext = createContext(null);

export function AppProvider({ children, initialBuilding = SAMPLE_BUILDING }) {
  // 1. Accessibility & Theme Preferences
  const [theme, setThemeState] = useState(() => {
    return storage.getItem(STORAGE_KEYS.THEME, 'dark');
  });

  const [fontSize, setFontSizeState] = useState(() => {
    return storage.getItem(STORAGE_KEYS.FONT_SIZE, 'normal');
  });

  const [reducedMotion, setReducedMotionState] = useState(() => {
    const saved = storage.getItem(STORAGE_KEYS.REDUCED_MOTION, null);
    if (saved !== null) return saved;
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return false;
  });

  const [preferAccessible, setPreferAccessibleState] = useState(() => {
    return storage.getItem(STORAGE_KEYS.PREFER_ACCESSIBLE, false);
  });

  const [voiceRate, setVoiceRateState] = useState(() => {
    return storage.getItem(STORAGE_KEYS.VOICE_RATE, 1.0);
  });

  const [voiceVolume, setVoiceVolumeState] = useState(() => {
    return storage.getItem(STORAGE_KEYS.VOICE_VOLUME, 1.0);
  });

  const [language, setLanguageState] = useState(() => {
    return storage.getItem(STORAGE_KEYS.LANGUAGE, 'en');
  });

  const [isOnline, setIsOnline] = useState(() => {
    return typeof navigator !== 'undefined' && 'onLine' in navigator ? navigator.onLine : true;
  });

  // 2. Active Tab & Navigation
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' | 'map' | 'settings'

  // 3. Map Data & Validation
  const [buildingData] = useState(initialBuilding);
  const mapValidation = useMemo(() => validateMapData(buildingData), [buildingData]);

  // 4. Floor & Location Selections
  const [selectedFloorId, setSelectedFloorId] = useState(() => {
    return buildingData?.floors?.[0]?.floorId || 'FLOOR_1';
  });

  // Original departure point selected by user
  const [originalStartLocationId, setOriginalStartLocationId] = useState('ENTRANCE_MAIN');

  // Currently verified checkpoint location (begins at original start location)
  const [currentCheckpointId, setCurrentCheckpointId] = useState('ENTRANCE_MAIN');

  // Selected target destination
  const [destinationLocationId, setDestinationLocationId] = useState('ROOM_103');

  // Algorithm selection ('astar' | 'dijkstra')
  const [routingAlgorithm, setRoutingAlgorithm] = useState('astar');

  // 5. Notifications & Status Alerts
  const [notification, setNotification] = useState(null);

  // 6. Navigation Session Lifecycle State
  const [navigationState, setNavigationState] = useState(NAVIGATION_STATES.ROUTE_READY);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  // Speech buffer record & announcement history log
  const [voiceStatus, setVoiceStatus] = useState(() => ({
    lastAnnouncement: 'Welcome to Accessible Indoor Navigation. Ready for route selection.',
    timestamp: 0,
  }));
  const [announcementHistory, setAnnouncementHistory] = useState(() => [
    {
      id: 1,
      text: 'Welcome to Accessible Indoor Navigation. Ready for route selection.',
      time: 'Startup',
      category: 'system',
    },
  ]);

  // Refs for race-condition and duplicate announcement prevention
  const lastScannedQrRef = useRef({ payload: '', time: 0 });
  const hasAnnouncedArrivalRef = useRef(false);

  // 7. QR Checkpoint Status
  const [checkpointStatus, setCheckpointStatus] = useState({
    state: 'idle', // 'idle' | 'valid' | 'invalid'
    message: 'No QR checkpoint scanned yet.',
    data: null,
  });

  // 8. Device Capabilities & Camera Hardware Coordination
  const capabilities = useMemo(() => checkBrowserCapabilities(), []);
  const [activeCameraUser, setActiveCameraUser] = useState(null); // null | 'qr' | 'vision'
  const [navMode, setNavMode] = useState(null); // null | 'camera' | 'voice_only'

  // Update DOM classes for Theme, Font Size, Reduced Motion
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-font-size', fontSize);
    if (reducedMotion) {
      root.setAttribute('data-reduced-motion', 'true');
    } else {
      root.removeAttribute('data-reduced-motion');
    }
  }, [theme, fontSize, reducedMotion]);

  // Setters with persistent storage
  const setTheme = useCallback((newTheme) => {
    setThemeState(newTheme);
    storage.setItem(STORAGE_KEYS.THEME, newTheme);
  }, []);

  const setFontSize = useCallback((newSize) => {
    setFontSizeState(newSize);
    storage.setItem(STORAGE_KEYS.FONT_SIZE, newSize);
  }, []);

  const setReducedMotion = useCallback((value) => {
    setReducedMotionState(value);
    storage.setItem(STORAGE_KEYS.REDUCED_MOTION, value);
  }, []);

  const setPreferAccessible = useCallback((value) => {
    setPreferAccessibleState(value);
    storage.setItem(STORAGE_KEYS.PREFER_ACCESSIBLE, value);
  }, []);

  const setVoiceRate = useCallback((rate) => {
    setVoiceRateState(rate);
    storage.setItem(STORAGE_KEYS.VOICE_RATE, rate);
  }, []);

  const setVoiceVolume = useCallback((vol) => {
    setVoiceVolumeState(vol);
    storage.setItem(STORAGE_KEYS.VOICE_VOLUME, vol);
  }, []);

  const setLanguage = useCallback((langCode) => {
    setLanguageState(langCode);
    storage.setItem(STORAGE_KEYS.LANGUAGE, langCode);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = langCode;
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  // Centralized Audio Subsystem Status (Truthful lifecycle state)
  const [audioEngineStatus, setAudioEngineStatus] = useState(getAudioStatus);

  useEffect(() => {
    const unsubscribe = addAudioStatusListener((status) => {
      setAudioEngineStatus(status);
    });
    return unsubscribe;
  }, []);

  // First-use accessible audio activation & test announcement
  const activateAndTestAudio = useCallback(async () => {
    const initRes = await initializeAudio();
    if (initRes.success) {
      await testAudioAnnouncement(language);
      return true;
    }
    return false;
  }, [language]);

  // Announce text audibly through the centralized speech service and update screen-reader record
  const announceVoice = useCallback(
    (text, force = false, priority = SPEECH_PRIORITY.ROUTINE) => {
      if (navigationState === NAVIGATION_STATES.PAUSED && !force) return;

      const effectivePriority = force ? SPEECH_PRIORITY.SAFETY : priority;

      speak(text, {
        priority: effectivePriority,
        rate: voiceRate,
        volume: voiceVolume,
        lang: language === 'hi' ? 'hi-IN' : 'en-US',
        force,
      });

      setVoiceStatus({ lastAnnouncement: text, timestamp: Date.now() });
      setAnnouncementHistory((prev) => [
        {
          id: Date.now(),
          text,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          category: force ? 'safety' : 'guidance',
        },
        ...prev.slice(0, 14),
      ]);
    },
    [navigationState, voiceRate, voiceVolume, language]
  );

  // Notification helper
  const notify = useCallback(
    (message, type = 'info', options = {}) => {
      const { speak = false, autoDismiss = 6000 } = options;
      const notifObj = {
        id: Date.now(),
        message,
        type, // 'info' | 'success' | 'warning' | 'error'
      };
      setNotification(notifObj);

      if (speak && capabilities.speechSynthesis) {
        announceVoice(message);
      }

      if (autoDismiss > 0) {
        setTimeout(() => {
          setNotification((curr) => (curr?.id === notifObj.id ? null : curr));
        }, autoDismiss);
      }
    },
    [capabilities.speechSynthesis, announceVoice]
  );

  const clearNotification = useCallback(() => {
    setNotification(null);
  }, []);

  // 9. Application Updates State, Auto-Check & Event Handlers
  const [activeUpdateData, setActiveUpdateData] = useState(null);

  const checkForAppUpdates = useCallback(async (manual = false) => {
    try {
      const result = await updateService.checkForUpdates(manual);
      if (result?.updateAvailable) {
        if (manual || !result.isPostponed) {
          setActiveUpdateData(result);
        }
        return result;
      }
      return result;
    } catch (err) {
      console.warn('Update check error:', err);
      return { updateAvailable: false, error: err.message };
    }
  }, []);

  useEffect(() => {
    // 1. Initial automated check 1.5s after boot
    const initialTimer = setTimeout(() => {
      checkForAppUpdates(false);
    }, 1500);

    // 2. Listen for 'app-release-published' event from Admin Panel
    const handleReleasePublished = () => {
      checkForAppUpdates(true);
    };

    // 3. Listen for direct 'app-update-available' event
    const handleUpdateAvailable = (e) => {
      if (e.detail?.updateAvailable) {
        setActiveUpdateData(e.detail);
      }
    };

    // 4. Periodic background check every 45s & on window focus
    const intervalTimer = setInterval(() => {
      checkForAppUpdates(false);
    }, 45000);

    const handleWindowFocus = () => {
      checkForAppUpdates(false);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('app-release-published', handleReleasePublished);
      window.addEventListener('app-update-available', handleUpdateAvailable);
      window.addEventListener('focus', handleWindowFocus);
    }

    return () => {
      clearTimeout(initialTimer);
      clearInterval(intervalTimer);
      if (typeof window !== 'undefined') {
        window.removeEventListener('app-release-published', handleReleasePublished);
        window.removeEventListener('app-update-available', handleUpdateAvailable);
        window.removeEventListener('focus', handleWindowFocus);
      }
    };
  }, [checkForAppUpdates]);

  // Online / Offline listener
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => {
      setIsOnline(true);
      notify('Network restored. Application is online.', 'success');
    };
    const handleOffline = () => {
      setIsOnline(false);
      notify('Network offline. Running safely on cached local app shell.', 'warning');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [notify]);

  // Helper setter for starting location (resets checkpoint to departure)
  const setStartLocationId = useCallback((newStartId) => {
    setOriginalStartLocationId(newStartId);
    setCurrentCheckpointId(newStartId);
    setCurrentStepIndex(0);
    hasAnnouncedArrivalRef.current = false;
  }, []);

  // Swap start and destination
  const swapStartAndDestination = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    const tempStart = currentCheckpointId || originalStartLocationId;
    setOriginalStartLocationId(destinationLocationId);
    setCurrentCheckpointId(destinationLocationId);
    setDestinationLocationId(tempStart);
    setCurrentStepIndex(0);
    hasAnnouncedArrivalRef.current = false;
    notify('Start location and destination swapped.', 'info', { speak: true });
  }, [currentCheckpointId, originalStartLocationId, destinationLocationId, notify]);

  // Clear selections
  const clearRouteSelections = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setOriginalStartLocationId('');
    setCurrentCheckpointId('');
    setDestinationLocationId('');
    setNavigationState(NAVIGATION_STATES.NO_ROUTE);
    setCurrentStepIndex(0);
    hasAnnouncedArrivalRef.current = false;
    notify('Route selections cleared. Please choose a new start and destination.', 'info', {
      speak: true,
    });
  }, [notify]);

  // Endpoint validation
  const effectiveStartId = currentCheckpointId || originalStartLocationId;

  const routeValidation = useMemo(() => {
    return validateRouteEndpoints(buildingData, effectiveStartId, destinationLocationId);
  }, [buildingData, effectiveStartId, destinationLocationId]);

  const originalStartLocation = useMemo(
    () => getLocationById(buildingData, originalStartLocationId),
    [buildingData, originalStartLocationId]
  );

  const currentCheckpointLocation = useMemo(
    () => getLocationById(buildingData, currentCheckpointId),
    [buildingData, currentCheckpointId]
  );

  const destinationLocation = useMemo(
    () => getLocationById(buildingData, destinationLocationId),
    [buildingData, destinationLocationId]
  );

  // Backward compatibility alias for startLocation
  const startLocation = currentCheckpointLocation || originalStartLocation;

  // Compute Shortest Path via Dijkstra or A* from current checkpoint to destination
  const activeRoute = useMemo(() => {
    if (!effectiveStartId || !destinationLocationId) {
      return null;
    }
    return findShortestPath(buildingData, effectiveStartId, destinationLocationId, {
      wheelchairOnly: preferAccessible,
      algorithm: routingAlgorithm,
    });
  }, [buildingData, effectiveStartId, destinationLocationId, preferAccessible, routingAlgorithm]);

  // Generate Turn-by-Turn Instructions from Active Route
  const routeInstructions = useMemo(() => {
    if (!activeRoute || !activeRoute.success) return null;
    return generateRouteInstructions(buildingData, activeRoute);
  }, [buildingData, activeRoute]);

  // Update Navigation Lifecycle State based on active route
  useEffect(() => {
    if (!effectiveStartId || !destinationLocationId) {
      setNavigationState(NAVIGATION_STATES.NO_ROUTE);
      return;
    }
    if (activeRoute && !activeRoute.success) {
      setNavigationState(NAVIGATION_STATES.ERROR);
      return;
    }
    if (effectiveStartId === destinationLocationId) {
      setNavigationState(NAVIGATION_STATES.DESTINATION_REACHED);
      return;
    }
    if (
      navigationState !== NAVIGATION_STATES.NAVIGATING &&
      navigationState !== NAVIGATION_STATES.PAUSED &&
      navigationState !== NAVIGATION_STATES.CHECKPOINT_VERIFIED
    ) {
      if (activeRoute?.success) {
        setNavigationState(NAVIGATION_STATES.ROUTE_READY);
      }
    }
  }, [effectiveStartId, destinationLocationId, activeRoute, navigationState]);

  // Navigation Guidance Controls
  const startNavigation = useCallback(() => {
    if (!activeRoute || !activeRoute.success || !routeInstructions?.steps?.length) {
      notify('Cannot start navigation: No valid route calculated.', 'error', { speak: true });
      return;
    }
    setNavigationState(NAVIGATION_STATES.NAVIGATING);
    setCurrentStepIndex(0);
    hasAnnouncedArrivalRef.current = false;

    const firstStep = routeInstructions.steps[0];
    const stepText = formatInstructionText(firstStep, language);
    const announcement =
      language === 'hi'
        ? `गंतव्य ${destinationLocation?.label} के लिए नेविगेशन शुरू। कुल दूरी ${activeRoute.totalDistance} मीटर। ${stepText}`
        : `Navigation started to ${destinationLocation?.label}. Total distance ${activeRoute.totalDistance} meters. ${firstStep.instructionText}`;
    announceVoice(announcement, true);
    notify(language === 'hi' ? 'आवाज मार्गदर्शन शुरू।' : 'Voice guidance started.', 'success');
  }, [activeRoute, routeInstructions, destinationLocation, announceVoice, notify, language]);

  const stopNavigation = useCallback(() => {
    // Cancel any active speech immediately
    cancelSpeech();
    setNavigationState(NAVIGATION_STATES.STOPPED);
    setCurrentStepIndex(0);
    setNavMode(null);
    setActiveCameraUser(null);
    announceVoice(language === 'hi' ? 'नेविगेशन समाप्त।' : 'Navigation stopped.', true);
    notify(language === 'hi' ? 'नेविगेशन समाप्त।' : 'Navigation stopped.', 'info');
  }, [announceVoice, notify, language]);

  const pauseVoice = useCallback(() => {
    pauseSpeech();
    setNavigationState(NAVIGATION_STATES.PAUSED);
    notify(language === 'hi' ? 'आवाज मार्गदर्शन रुका।' : 'Voice guidance paused.', 'info');
  }, [notify, language]);

  const resumeVoice = useCallback(() => {
    resumeSpeech();
    setNavigationState(NAVIGATION_STATES.NAVIGATING);
    if (routeInstructions?.steps?.[currentStepIndex]) {
      const step = routeInstructions.steps[currentStepIndex];
      const stepText = formatInstructionText(step, language);
      const msg =
        language === 'hi' ? `मार्गदर्शन फिर शुरू। ${stepText}` : `Resumed guidance. ${step.instructionText}`;
      announceVoice(msg, true);
    }
    notify(language === 'hi' ? 'आवाज मार्गदर्शन जारी।' : 'Voice guidance resumed.', 'info');
  }, [routeInstructions, currentStepIndex, announceVoice, notify, language]);

  const repeatCurrentInstruction = useCallback(() => {
    if (routeInstructions?.steps?.[currentStepIndex]) {
      const step = routeInstructions.steps[currentStepIndex];
      const stepText = formatInstructionText(step, language);
      announceVoice(stepText, true);
    } else {
      announceVoice(language === 'hi' ? 'कोई निर्देश उपलब्ध नहीं।' : 'No active instruction available.', true);
    }
  }, [routeInstructions, currentStepIndex, announceVoice, language]);

  const nextStep = useCallback(() => {
    if (!routeInstructions?.steps?.length) return;
    const nextIdx = Math.min(currentStepIndex + 1, routeInstructions.steps.length - 1);
    setCurrentStepIndex(nextIdx);
    const step = routeInstructions.steps[nextIdx];
    const stepText = formatInstructionText(step, language);
    announceVoice(stepText, true);

    if (step.isArrival && !hasAnnouncedArrivalRef.current) {
      hasAnnouncedArrivalRef.current = true;
      setNavigationState(NAVIGATION_STATES.DESTINATION_REACHED);
      notify(`Arrived at destination: ${step.locationLabel}!`, 'success', { speak: false });
    }
  }, [routeInstructions, currentStepIndex, announceVoice, notify, language]);

  const previousStep = useCallback(() => {
    if (!routeInstructions?.steps?.length) return;
    const prevIdx = Math.max(currentStepIndex - 1, 0);
    setCurrentStepIndex(prevIdx);
    const step = routeInstructions.steps[prevIdx];
    const stepText = formatInstructionText(step, language);
    announceVoice(stepText, true);
  }, [routeInstructions, currentStepIndex, announceVoice, language]);

  // QR Checkpoint Handler with duplicate scan suppression and route recalculation
  const processQrCheckpoint = useCallback(
    (rawPayload, updateLocation = true) => {
      const now = Date.now();
      // Duplicate scan prevention (within 2.5s)
      if (
        lastScannedQrRef.current.payload === rawPayload &&
        now - lastScannedQrRef.current.time < 2500
      ) {
        return { success: false, duplicate: true, message: 'Duplicate scan ignored.' };
      }
      lastScannedQrRef.current = { payload: rawPayload, time: now };

      const validation = validateQrCheckpoint(rawPayload, buildingData);

      if (!validation.isValid) {
        setCheckpointStatus({
          state: 'invalid',
          message: validation.error,
          data: null,
        });
        notify(`QR Checkpoint Rejected: ${validation.error}`, 'error', { speak: true });
        return { success: false, error: validation.error };
      }

      setCheckpointStatus({
        state: 'valid',
        message: `Verified: ${validation.checkpoint.locationLabel} (${validation.checkpoint.floorName})`,
        data: validation.checkpoint,
      });

      if (updateLocation) {
        const scannedId = validation.checkpoint.locationId;
        const scannedFloor = validation.checkpoint.floorId;

        // Cancel previous speech if new route is being loaded
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }

        // Set verified checkpoint as current position
        setCurrentCheckpointId(scannedId);
        setSelectedFloorId(scannedFloor);
        setCurrentStepIndex(0);

        // Check if user has reached destination
        if (scannedId === destinationLocationId) {
          setNavigationState(NAVIGATION_STATES.DESTINATION_REACHED);
          if (!hasAnnouncedArrivalRef.current) {
            hasAnnouncedArrivalRef.current = true;
            notify(
              `Destination reached! You have arrived at ${validation.checkpoint.locationLabel}.`,
              'success',
              { speak: true }
            );
          }
        } else {
          // If navigation was active, speak updated checkpoint and remaining step
          if (navigationState === NAVIGATION_STATES.NAVIGATING) {
            setNavigationState(NAVIGATION_STATES.CHECKPOINT_VERIFIED);
            notify(
              `Checkpoint verified at ${validation.checkpoint.locationLabel}. Route updated.`,
              'success',
              { speak: true }
            );
          } else {
            notify(
              `Checkpoint verified at ${validation.checkpoint.locationLabel}. Current position updated.`,
              'success',
              { speak: false }
            );
          }
        }
      } else {
        notify(
          `Checkpoint verified for ${validation.checkpoint.locationLabel}.`,
          'success',
          { speak: true }
        );
      }

      return { success: true, checkpoint: validation.checkpoint };
    },
    [buildingData, destinationLocationId, navigationState, notify]
  );

  const isNavigating =
    navigationState === NAVIGATION_STATES.NAVIGATING ||
    navigationState === NAVIGATION_STATES.CHECKPOINT_VERIFIED ||
    navigationState === NAVIGATION_STATES.PAUSED;
  const isVoicePaused = navigationState === NAVIGATION_STATES.PAUSED;

  const contextValue = {
    // Accessibility / Themes
    theme,
    setTheme,
    fontSize,
    setFontSize,
    reducedMotion,
    setReducedMotion,
    preferAccessible,
    setPreferAccessible,
    voiceRate,
    setVoiceRate,
    voiceVolume,
    setVoiceVolume,
    language,
    setLanguage,
    isOnline,
    t: (key) => t(key, language),
    formatInstructionText: (step) => formatInstructionText(step, language),

    // Navigation Tabs
    activeTab,
    setActiveTab,

    // Map Data
    buildingData,
    mapValidation,
    selectedFloorId,
    setSelectedFloorId,

    // Selections & Checkpoints
    originalStartLocationId,
    currentCheckpointId,
    startLocationId: effectiveStartId,
    setStartLocationId,
    destinationLocationId,
    setDestinationLocationId,
    originalStartLocation,
    currentCheckpointLocation,
    startLocation,
    destinationLocation,
    routeValidation,
    swapStartAndDestination,
    clearRouteSelections,

    // Pathfinding & Instructions
    routingAlgorithm,
    setRoutingAlgorithm,
    activeRoute,
    routeInstructions,

    // Navigation Lifecycle & Voice Controls
    navigationState,
    isNavigating,
    currentStepIndex,
    isVoicePaused,
    startNavigation,
    stopNavigation,
    pauseVoice,
    resumeVoice,
    pauseNavigation: pauseVoice,
    resumeNavigation: resumeVoice,
    repeatCurrentInstruction,
    nextStep,
    previousStep,

    // Notifications & Status
    notification,
    notify,
    clearNotification,

    // Voice Guidance, Centralized Audio Engine & Announcements Log
    voiceStatus,
    announcementHistory,
    announceVoice,
    audioEngineStatus,
    activateAndTestAudio,
    initializeAudio,
    testAudioAnnouncement,
    cancelSpeech,

    // QR Checkpoints
    checkpointStatus,
    processQrCheckpoint,

    // Device Capabilities & Camera Coordination
    capabilities,
    activeCameraUser,
    setActiveCameraUser,
    navMode,
    setNavMode,

    // App Updates & Version Management
    activeUpdateData,
    setActiveUpdateData,
    checkForAppUpdates,
  };

  return <AppContext.Provider value={contextValue}>{children}</AppContext.Provider>;
}

export { AppContext };
export { useApp } from './useApp';
