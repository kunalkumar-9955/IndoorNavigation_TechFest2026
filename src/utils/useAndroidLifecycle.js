/**
 * Android Native Lifecycle and Hardware Controls Hook
 * Manages Android Back Button, Foreground/Background state transitions,
 * and WebView camera/speech resource conservation.
 */

import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { useApp } from '../context/AppContext';
import { NAVIGATION_STATES } from '../context/navigationStates';
import { cancelSpeech } from '../services/speechService';
import { HapticService } from '../services/hapticService';

export function useAndroidLifecycle() {
  const {
    activeTab,
    setActiveTab,
    navigationState,
    stopNavigation,
    setActiveCameraUser,
    announceVoice,
    language,
  } = useApp();

  useEffect(() => {
    if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) {
      return;
    }

    // 1. Android Hardware Back Button Handler
    const backListenerPromise = CapApp.addListener('backButton', ({ canGoBack }) => {
      HapticService.lightImpact();

      // If on sub-tabs (map, vision, settings), navigate back to main dashboard
      if (activeTab !== 'dashboard') {
        setActiveTab('dashboard');
        return;
      }

      // If active navigation session is running, announce warning before stopping
      if (navigationState === NAVIGATION_STATES.NAVIGATING) {
        if (stopNavigation) {
          stopNavigation();
          const msg = language === 'hi' 
            ? 'नेविगेशन रोक दिया गया है।'
            : 'Navigation stopped by back button.';
          if (announceVoice) announceVoice(msg, 'safety');
        }
        return;
      }

      // If in browser history stack can go back
      if (canGoBack) {
        window.history.back();
      } else {
        // Safe exit
        CapApp.exitApp();
      }
    });

    // 2. Android App State Change (Foreground / Background)
    const stateListenerPromise = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) {
        // App went to background: pause camera hardware and speech to conserve battery
        if (setActiveCameraUser) {
          setActiveCameraUser(null);
        }
        cancelSpeech();
      } else {
        // App returned to foreground
        HapticService.lightImpact();
      }
    });

    return () => {
      backListenerPromise.then((handle) => handle.remove()).catch(() => {});
      stateListenerPromise.then((handle) => handle.remove()).catch(() => {});
    };
  }, [activeTab, setActiveTab, navigationState, stopNavigation, setActiveCameraUser, announceVoice, language]);
}
