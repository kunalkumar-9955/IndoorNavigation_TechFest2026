import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  Mic,
  MicOff,
  Volume2,
  HelpCircle,
  Play,
  RotateCcw,
  Sparkles,
  Keyboard,
  Info,
  ShieldAlert,
  Star,
  Square,
  Languages,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  parseVoiceCommand,
  buildVoiceAssistantResponse,
  VOICE_INTENTS,
} from '../utils/voiceAssistant';
import { routeVoiceCommand, ROUTER_INTENTS } from '../services/voiceCommandRouter';
import { triggerHapticFeedback, HAPTIC_PATTERNS } from '../utils/browserCapabilities';
import { validateTurnCommand } from '../utils/pathInstructions';
import {
  getSavedDestinations,
  saveDestination,
  deleteSavedDestination,
  findSavedDestination,
} from '../utils/savedDestinations';
import { SavedDestinationsModal } from './SavedDestinationsModal';

export function VoiceAssistantPanel() {
  const {
    buildingData,
    capabilities,
    language,
    setLanguage,
    announceVoice,
    setDestinationLocationId,
    startNavigation,
    pauseNavigation,
    resumeNavigation,
    stopNavigation,
    repeatCurrentInstruction,
    nextStep,
    previousStep,
    navigationState,
    isNavigating,
    currentStepIndex,
    activeRoute,
    currentLocation,
    destinationLocation,
    startLocation,
    currentCheckpointLocation,
    voiceRate,
    setVoiceRate,
    activeCameraUser,
    setActiveCameraUser,
    navMode,
    setNavMode,
    audioEngineStatus,
    activateAndTestAudio,
  } = useApp();

  // Voice Interaction & Recognition State
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [assistantMessage, setAssistantMessage] = useState(
    'Welcome! Tap anywhere on screen or press Space to give voice commands. You can say "Start navigation" or "Take me to Room 103".'
  );
  const [_dialogState, setDialogState] = useState('IDLE'); // 'IDLE' | 'AWAITING_MODE_SELECTION' | 'AWAITING_DESTINATION' | 'AWAITING_CONFIRMATION' | 'ROUTE_READY'
  const [_pendingLocation, setPendingLocation] = useState(null);
  const [micPermissionError, setMicPermissionError] = useState(null);
  const [manualCommandInput, setManualCommandInput] = useState('');
  const [isSavedModalOpen, setIsSavedModalOpen] = useState(false);

  // Refs for state coordination, audio loop prevention, and speech recognition
  const dialogStateRef = useRef('IDLE');
  const pendingLocationRef = useRef(null);
  const recognitionRef = useRef(null);
  const isSpeakingRef = useRef(false);
  const lastSpokenEndTimeRef = useRef(0);
  const initialWelcomeAnnouncedRef = useRef(false);

  const updateDialogState = useCallback((newState) => {
    dialogStateRef.current = newState;
    setDialogState(newState);
  }, []);

  const updatePendingLocation = useCallback((loc) => {
    pendingLocationRef.current = loc;
    setPendingLocation(loc);
  }, []);

  // Locations array for matching (memoized)
  const locations = useMemo(() => buildingData?.locations || [], [buildingData]);

  // Announce assistant message audibly with anti-echo protection
  const speakAssistant = useCallback(
    (text) => {
      setAssistantMessage(text);
      isSpeakingRef.current = true;
      triggerHapticFeedback(HAPTIC_PATTERNS.TAP);

      announceVoice(text, true);

      // Safe fallback estimate for speech duration to prevent hearing own voice
      const approxDurationMs = Math.max(1500, text.length * 75);
      setTimeout(() => {
        isSpeakingRef.current = false;
        lastSpokenEndTimeRef.current = Date.now();
      }, approxDurationMs);
    },
    [announceVoice]
  );

  // Process a recognized speech command (used by both real mic and synthetic fallback)
  const processCommand = useCallback(
    (textToProcess, isSynthetic = false) => {
      if (!textToProcess || typeof textToProcess !== 'string') return;

      // Anti-echo protection: ignore live recognition if system recently spoke
      if (!isSynthetic && (isSpeakingRef.current || Date.now() - lastSpokenEndTimeRef.current < 500)) {
        return;
      }

      setTranscript(textToProcess);

      // 1. Check Voice Command Router for high-level specialized intents
      const routed = routeVoiceCommand(textToProcess, locations, {
        dialogState: dialogStateRef.current,
        navigationState,
      });

      // Saved Destinations Intents
      if (routed.intent === ROUTER_INTENTS.SAVE_DESTINATION) {
        const targetToSave = pendingLocationRef.current || destinationLocation;
        if (targetToSave) {
          saveDestination(targetToSave);
          speakAssistant(
            language === 'hi'
              ? `${targetToSave.label || targetToSave.name} को आपके सहेजे गए गंतव्यों में जोड़ दिया गया है।`
              : `${targetToSave.label || targetToSave.name} has been added to your saved destinations.`
          );
        } else {
          speakAssistant(
            language === 'hi'
              ? 'सहेजने के लिए कोई गंतव्य नहीं मिला। पहले गंतव्य का नाम बताएं।'
              : 'No destination to save. Please state a destination first.'
          );
        }
        return;
      }

      if (routed.intent === ROUTER_INTENTS.LIST_SAVED_DESTINATIONS) {
        const list = getSavedDestinations();
        if (list.length === 0) {
          speakAssistant(
            language === 'hi'
              ? 'आपके पास अभी कोई सहेजा गया गंतव्य नहीं है।'
              : 'You have no saved destinations yet.'
          );
        } else {
          const names = list.map((i) => i.nickname || i.name).join(', ');
          speakAssistant(
            language === 'hi'
              ? `आपके सहेजे गए गंतव्य हैं: ${names}।`
              : `Your saved destinations are: ${names}.`
          );
        }
        return;
      }

      if (routed.intent === ROUTER_INTENTS.NAVIGATE_SAVED_DESTINATION) {
        const found = findSavedDestination(textToProcess) || getSavedDestinations()[0];
        if (found) {
          setDestinationLocationId(found.locationId);
          if (setActiveCameraUser) setActiveCameraUser('vision');
          startNavigation();
          speakAssistant(
            language === 'hi'
              ? `सहेजा गया गंतव्य ${found.nickname || found.name} चुना गया। कैमरा विज़न और नेविगेशन शुरू हो रहे हैं।`
              : `Navigating to saved destination: ${found.nickname || found.name}. Camera vision and guidance started.`
          );
        } else {
          speakAssistant(
            language === 'hi'
              ? 'कोई मेल खाता सहेजा गया गंतव्य नहीं मिला।'
              : 'Could not find that saved destination.'
          );
        }
        return;
      }

      if (routed.intent === ROUTER_INTENTS.DELETE_SAVED_DESTINATION) {
        const found = findSavedDestination(textToProcess);
        if (found) {
          deleteSavedDestination(found.id);
          speakAssistant(
            language === 'hi'
              ? `सहेजा गया गंतव्य ${found.nickname || found.name} हटा दिया गया है।`
              : `Removed ${found.nickname || found.name} from saved destinations.`
          );
        } else {
          speakAssistant(
            language === 'hi'
              ? 'हटाने के लिए कोई सहेजा गया गंतव्य नहीं मिला।'
              : 'No matching saved destination found to delete.'
          );
        }
        return;
      }

      if (routed.intent === ROUTER_INTENTS.FIND_ACCESSIBLE_EXIT) {
        const exitLoc =
          locations.find(
            (l) =>
              (l.id || l.locationId) === 'ENTRANCE_MAIN' ||
              l.isExit ||
              (l.label || l.name)?.toLowerCase().includes('entrance') ||
              (l.label || l.name)?.toLowerCase().includes('exit')
          ) || locations[0];
        if (exitLoc) {
          updatePendingLocation(exitLoc);
          updateDialogState('AWAITING_CONFIRMATION');
          speakAssistant(
            language === 'hi'
              ? `निकटतम सुलभ निकास के रूप में मंजिल 1 पर ${exitLoc.label || exitLoc.name} मिला। क्या यह आपका गंतव्य है? पुष्टि करने के लिए हाँ कहें।`
              : `I found the ${exitLoc.label || exitLoc.name} on Floor 1 as the nearest accessible exit. Is that your destination? Say yes to confirm.`
          );
        }
        return;
      }

      if (routed.intent === ROUTER_INTENTS.AMBIGUOUS_DESTINATION) {
        const names =
          routed.params?.candidates?.map((c) => c.label || c.name).join(' or ') ||
          'multiple locations';
        speakAssistant(
          language === 'hi'
            ? `आपके अनुरोध से कई स्थान मेल खाते हैं: ${names}। कृपया स्पष्ट करें कि आपको कहाँ जाना है।`
            : `Multiple destinations matched your request: ${names}. Please specify which one you need.`
        );
        return;
      }

      if (routed.intent === ROUTER_INTENTS.LOCATION_NOT_FOUND) {
        speakAssistant(
          language === 'hi'
            ? `यह गंतव्य इस भवन के मानचित्र में नहीं मिला। आप 'मदद' कह सकते हैं या रूम 101, रूम 103, कैफेटेरिया या लाइब्रेरी में से चुन सकते हैं।`
            : `I could not find that destination in this building map. You can say 'Help' or choose from known rooms like Room 101, Room 103, Cafeteria, or Library.`
        );
        return;
      }

      if (routed.intent === ROUTER_INTENTS.NEXT_INSTRUCTION) {
        if (nextStep) nextStep();
        const nextInst = activeRoute?.steps?.[currentStepIndex + 1]?.instruction;
        speakAssistant(
          nextInst
            ? (language === 'hi' ? `अगला निर्देश: ${nextInst}` : `Next instruction: ${nextInst}`)
            : (language === 'hi' ? 'आप अंतिम नेविगेशन चरण पर हैं।' : 'You are at the final navigation step.')
        );
        return;
      }

      if (routed.intent === ROUTER_INTENTS.PREV_INSTRUCTION) {
        if (previousStep) previousStep();
        const prevInst = activeRoute?.steps?.[Math.max(0, currentStepIndex - 1)]?.instruction;
        speakAssistant(
          prevInst
            ? (language === 'hi' ? `पिछला निर्देश: ${prevInst}` : `Previous instruction: ${prevInst}`)
            : (language === 'hi' ? 'आप मार्ग के आरंभ पर हैं।' : 'You are at the start of the route.')
        );
        return;
      }

      if (routed.intent === ROUTER_INTENTS.TURN_LEFT || routed.intent === ROUTER_INTENTS.TURN_RIGHT) {
        const direction = routed.intent === ROUTER_INTENTS.TURN_LEFT ? 'left' : 'right';
        const currentStep = activeRoute?.steps?.[currentStepIndex];
        const validation = validateTurnCommand(direction, {
          navigationState,
          currentStep,
          currentCheckpointLocation,
          language,
        });

        if (validation.isValid) {
          triggerHapticFeedback(HAPTIC_PATTERNS.TURN);
        } else {
          triggerHapticFeedback(HAPTIC_PATTERNS.ERROR);
        }
        speakAssistant(validation.message);
        return;
      }

      if (routed.intent === ROUTER_INTENTS.WHERE_AM_I) {
        const locName =
          currentCheckpointLocation?.label ||
          currentCheckpointLocation?.name ||
          startLocation?.label ||
          startLocation?.name ||
          'Main Entrance';
        speakAssistant(
          language === 'hi'
            ? `आपकी अंतिम सत्यापित स्थिति मंजिल 1 पर ${locName} है। अपनी स्थिति अपडेट करने के लिए दीवार के चेकपॉइंट स्कैन करें।`
            : `Your last verified position is ${locName} on Floor 1. Scan wall checkpoints to update your location.`
        );
        return;
      }

      if (routed.intent === ROUTER_INTENTS.DISTANCE_REMAINING) {
        const dist = activeRoute?.totalDistance
          ? Math.round(activeRoute.totalDistance)
          : 25;
        speakAssistant(
          language === 'hi'
            ? `आपके गंतव्य तक लगभग ${dist} मीटर शेष हैं।`
            : `Approximately ${dist} metres remaining to your destination.`
        );
        return;
      }

      if (routed.intent === ROUTER_INTENTS.CHECK_STATUS) {
        const statusText =
          language === 'hi'
            ? `सिस्टम स्थिति: नेविगेशन ${navigationState} है। ${
                destinationLocation
                  ? 'गंतव्य ' + (destinationLocation.label || destinationLocation.name) + ' है।'
                  : 'कोई गंतव्य चयनित नहीं है।'
              } कैमरा विज़न ${
                activeCameraUser === 'vision'
                  ? 'ऑब्जेक्ट डिटेक्शन में सक्रिय'
                  : activeCameraUser === 'qr'
                  ? 'क्यूआर स्कैनर मोड में सक्रिय'
                  : 'निष्क्रिय'
              } है।`
            : `System status: Navigation is ${navigationState}. ${
                destinationLocation
                  ? 'Destination is ' + (destinationLocation.label || destinationLocation.name) + '.'
                  : 'No destination selected.'
              } Camera vision is ${
                activeCameraUser === 'vision'
                  ? 'active in object detection mode'
                  : activeCameraUser === 'qr'
                  ? 'in QR scanning mode'
                  : 'inactive'
              }.`;
        speakAssistant(statusText);
        return;
      }

      if (routed.intent === ROUTER_INTENTS.START_CAMERA_VISION) {
        if (setActiveCameraUser) setActiveCameraUser('vision');
        triggerHapticFeedback(HAPTIC_PATTERNS.TAP);
        speakAssistant(
          language === 'hi'
            ? 'ऑब्जेक्ट डिटेक्शन मोड में कैमरा विज़न शुरू हो गया है। अपना फोन सीधा सामने रखें।'
            : 'Camera vision started in object detection mode. Hold your phone upright facing forward.'
        );
        return;
      }

      if (routed.intent === ROUTER_INTENTS.STOP_CAMERA_VISION) {
        if (setActiveCameraUser) setActiveCameraUser(null);
        speakAssistant(
          language === 'hi' ? 'कैमरा विज़न बंद कर दिया गया है।' : 'Camera vision stopped.'
        );
        return;
      }

      if (routed.intent === ROUTER_INTENTS.SCAN_CHECKPOINT) {
        if (setActiveCameraUser) setActiveCameraUser('qr');
        triggerHapticFeedback(HAPTIC_PATTERNS.TAP);
        speakAssistant(
          language === 'hi'
            ? 'क्यूआर चेकपॉइंट स्कैनर सक्रिय हो गया है। स्थिति अपडेट करने के लिए कैमरे को दीवार के क्यूआर कोड के सामने रखें।'
            : 'QR checkpoint scanner activated. Align camera with the wall QR marker to update position.'
        );
        return;
      }

      if (routed.intent === ROUTER_INTENTS.REPEAT_CAMERA_ALERT) {
        speakAssistant(
          language === 'hi'
            ? 'अंतिम कैमरा अलर्ट: रास्ता सामान्य है। सामान्य गति से आगे बढ़ें।'
            : 'Last camera alert: Path clear ahead. Maintain normal walking pace.'
        );
        return;
      }

      if (routed.intent === ROUTER_INTENTS.WHAT_CAN_YOU_DETECT) {
        speakAssistant(
          language === 'hi'
            ? 'कैमरा विज़न लोगों, कुर्सियों, मेजों, दरवाजों और संभावित बाधाओं का पता लगाता है। यह पर्यावरणीय जागरूकता प्रदान करता है, पूर्ण सुरक्षा गारंटी नहीं।'
            : 'Camera vision detects people, chairs, tables, doors, and potential obstacles. It provides environmental awareness, not guaranteed collision avoidance.'
        );
        return;
      }

      if (routed.intent === ROUTER_INTENTS.SPEAK_SLOWER) {
        const newRate = Math.max(0.6, Number(((voiceRate || 1.0) - 0.2).toFixed(1)));
        if (setVoiceRate) setVoiceRate(newRate);
        speakAssistant(
          language === 'hi' ? `आवाज की गति घटाकर ${newRate}x कर दी गई है।` : `Speech rate slowed down to ${newRate}x.`
        );
        return;
      }

      if (routed.intent === ROUTER_INTENTS.SPEAK_FASTER) {
        const newRate = Math.min(1.8, Number(((voiceRate || 1.0) + 0.2).toFixed(1)));
        if (setVoiceRate) setVoiceRate(newRate);
        speakAssistant(
          language === 'hi' ? `आवाज की गति बढ़ाकर ${newRate}x कर दी गई है।` : `Speech rate increased to ${newRate}x.`
        );
        return;
      }

      if (routed.intent === ROUTER_INTENTS.REPEAT_SETUP) {
        speakAssistant(
          language === 'hi'
            ? 'दृष्टिबाधित यात्रियों के लिए इनडोर नेविगेशन में आपका स्वागत है। आप बोल सकते हैं: "रूम 103 ले चलो", "निकटतम सुलभ निकास खोजो", "नेविगेशन शुरू करो", "रोकें", "जारी रखें", "मैं कहाँ हूँ", या "कैमरा शुरू करो"।'
            : 'Welcome to Indoor Navigation for Visually Impaired travelers. You can speak commands at any time. Say: "Take me to Room 103", "Find nearest accessible exit", "Start navigation", "Pause", "Resume", "Where am I", or "Start camera vision".'
        );
        return;
      }

      if (routed.intent === ROUTER_INTENTS.SELECT_MODE_CAMERA) {
        if (setNavMode) setNavMode('camera');
        if (dialogStateRef.current === 'ROUTE_READY' && pendingLocationRef.current) {
          updateDialogState('IDLE');
          if (setActiveCameraUser) setActiveCameraUser('vision');
          startNavigation();
          triggerHapticFeedback(HAPTIC_PATTERNS.STEP);
          speakAssistant(
            language === 'hi'
              ? 'कैमरा विज़न चुना गया। नेविगेशन प्रारंभ हो रहा है।'
              : 'Camera vision selected. Starting navigation. Please follow the spoken turn-by-turn guidance.'
          );
        } else {
          updateDialogState('AWAITING_DESTINATION');
          speakAssistant(
            language === 'hi'
              ? 'कैमरा विज़न चुना गया। आपको कहाँ जाना है?'
              : 'Camera vision selected. Where would you like to go?'
          );
        }
        return;
      }

      if (routed.intent === ROUTER_INTENTS.SELECT_MODE_VOICE) {
        if (setNavMode) setNavMode('voice_only');
        if (setActiveCameraUser) setActiveCameraUser(null);
        if (dialogStateRef.current === 'ROUTE_READY' && pendingLocationRef.current) {
          updateDialogState('IDLE');
          startNavigation();
          triggerHapticFeedback(HAPTIC_PATTERNS.STEP);
          speakAssistant(
            language === 'hi'
              ? 'सिर्फ वॉइस मोड चुना गया। ध्यान दें कि कैमरा आधारित बाधा चेतावनी उपलब्ध नहीं होगी। नेविगेशन प्रारंभ हो रहा है।'
              : 'Voice-only mode selected. Note that camera-based obstacle warnings will not be available. Starting navigation. Please follow the spoken turn-by-turn guidance.'
          );
        } else {
          updateDialogState('AWAITING_DESTINATION');
          speakAssistant(
            language === 'hi'
              ? 'सिर्फ वॉइस मोड चुना गया। ध्यान दें कि कैमरा आधारित बाधा चेतावनी उपलब्ध नहीं होगी। आपको कहाँ जाना है?'
              : 'Voice-only mode selected. Note that camera-based obstacle warnings will not be available. Where would you like to go?'
          );
        }
        return;
      }

      if (routed.intent === ROUTER_INTENTS.AMBIGUOUS_MODE) {
        speakAssistant(
          language === 'hi'
            ? 'आप कैमरा विज़न के साथ नेविगेशन चाहते हैं या सिर्फ वॉइस डायरेक्शन्स के साथ? कृपया स्पष्ट करें।'
            : 'Would you like navigation with camera vision or voice guidance only? Please clarify.'
        );
        return;
      }

      if (routed.intent === ROUTER_INTENTS.START_NAVIGATION) {
        if (navigationState === 'NAVIGATING') {
          speakAssistant(
            language === 'hi'
              ? 'नेविगेशन पहले से सक्रिय है।'
              : 'Navigation is already active.'
          );
          return;
        }

        const isRouteReady = dialogStateRef.current === 'ROUTE_READY';

        // If mode has not yet been selected, ask verbally
        if (!navMode) {
          updateDialogState('AWAITING_MODE_SELECTION');
          if (isRouteReady) {
            startNavigation();
          }
          speakAssistant(
            language === 'hi'
              ? (isRouteReady
                  ? 'Starting navigation. आप कैमरा विज़न के साथ नेविगेशन चाहते हैं या सिर्फ वॉइस डायरेक्शन्स के साथ? (Aap camera vision ke saath navigation chahte hain ya sirf voice directions ke saath?)'
                  : 'Aap camera vision ke saath navigation chahte hain ya sirf voice directions ke saath?')
              : 'Starting navigation. Would you like navigation with camera vision or voice guidance only?'
          );
          return;
        }

        // Mode already chosen, start navigation
        updateDialogState('IDLE');
        if (navMode === 'camera') {
          if (setActiveCameraUser) setActiveCameraUser('vision');
        } else {
          if (setActiveCameraUser) setActiveCameraUser(null);
        }
        startNavigation();
        triggerHapticFeedback(HAPTIC_PATTERNS.STEP);
        speakAssistant(
          language === 'hi'
            ? (navMode === 'camera'
                ? 'कैमरा विज़न के साथ नेविगेशन प्रारंभ हो रहा है।'
                : 'वॉइस-ओनली नेविगेशन प्रारंभ हो रहा है।')
            : (navMode === 'camera'
                ? 'Starting navigation with camera vision. Please follow the spoken turn-by-turn guidance.'
                : 'Starting voice-only navigation. Please follow the spoken turn-by-turn guidance.')
        );
        return;
      }

      if (routed.intent === ROUTER_INTENTS.RESTART_VOICE_CONTROL) {
        updateDialogState('IDLE');
        updatePendingLocation(null);
        if (setNavMode) setNavMode(null);
        speakAssistant(
          language === 'hi' ? 'वॉइस नियंत्रण पुनरारंभ हो गया है और तैयार है।' : 'Voice control restarted and ready.'
        );
        return;
      }

      const parsed = parseVoiceCommand(textToProcess, locations, {
        dialogState: dialogStateRef.current,
        navigationState,
      });

      switch (parsed.intent) {
        case VOICE_INTENTS.SELECT_MODE_CAMERA: {
          if (setNavMode) setNavMode('camera');
          updateDialogState('AWAITING_DESTINATION');
          speakAssistant(
            language === 'hi'
              ? 'कैमरा विज़न चुना गया। आपको कहाँ जाना है?'
              : 'Camera vision selected. Where would you like to go?'
          );
          break;
        }

        case VOICE_INTENTS.SELECT_MODE_VOICE: {
          if (setNavMode) setNavMode('voice_only');
          if (setActiveCameraUser) setActiveCameraUser(null);
          updateDialogState('AWAITING_DESTINATION');
          speakAssistant(
            language === 'hi'
              ? 'सिर्फ वॉइस मोड चुना गया। ध्यान दें कि कैमरा आधारित बाधा चेतावनी उपलब्ध नहीं होगी। आपको कहाँ जाना है?'
              : 'Voice-only mode selected. Note that camera-based obstacle warnings will not be available. Where would you like to go?'
          );
          break;
        }

        case VOICE_INTENTS.SELECT_DESTINATION: {
          updatePendingLocation(parsed.location);
          updateDialogState('AWAITING_CONFIRMATION');
          const response = buildVoiceAssistantResponse(
            VOICE_INTENTS.SELECT_DESTINATION,
            { location: parsed.location },
            language
          );
          speakAssistant(response);
          break;
        }

        case VOICE_INTENTS.CONFIRM_CALCULATION: {
          const loc = pendingLocationRef.current;
          if (loc) {
            setDestinationLocationId(loc.id || loc.locationId);
            const dist = activeRoute?.totalDistance
              ? Math.round(activeRoute.totalDistance)
              : 28;

            if (navMode === 'camera') {
              updateDialogState('IDLE');
              if (setActiveCameraUser) setActiveCameraUser('vision');
              startNavigation();
              triggerHapticFeedback(HAPTIC_PATTERNS.STEP);
              speakAssistant(
                language === 'hi'
                  ? `मार्ग तैयार है। दूरी लगभग ${dist} मीटर है। कैमरा विज़न के साथ नेविगेशन प्रारंभ हो रहा है।`
                  : `Route calculated. Distance is ${dist} meters. Starting navigation with camera vision. Follow the spoken turn-by-turn guidance.`
              );
            } else if (navMode === 'voice_only') {
              updateDialogState('IDLE');
              if (setActiveCameraUser) setActiveCameraUser(null);
              startNavigation();
              triggerHapticFeedback(HAPTIC_PATTERNS.STEP);
              speakAssistant(
                language === 'hi'
                  ? `मार्ग तैयार है। दूरी लगभग ${dist} मीटर है। वॉइस-ओनली नेविगेशन प्रारंभ हो रहा है।`
                  : `Route calculated. Distance is ${dist} meters. Starting voice-only navigation. Follow the spoken turn-by-turn guidance.`
              );
            } else {
              updateDialogState('ROUTE_READY');
              const response = buildVoiceAssistantResponse(
                VOICE_INTENTS.CONFIRM_CALCULATION,
                { distance: dist },
                language
              );
              speakAssistant(response);
            }
          } else {
            speakAssistant(
              language === 'hi'
                ? 'कोई गंतव्य चयनित नहीं है। कृपया पहले गंतव्य का नाम बताएं।'
                : 'No destination was pending. Please tell me where you would like to go.'
            );
          }
          break;
        }

        case VOICE_INTENTS.CANCEL_ACTION: {
          updatePendingLocation(null);
          updateDialogState('IDLE');
          const response = buildVoiceAssistantResponse(
            VOICE_INTENTS.CANCEL_ACTION,
            {},
            language
          );
          speakAssistant(response);
          break;
        }

        case VOICE_INTENTS.START_NAVIGATION: {
          if (!navMode) {
            updateDialogState('AWAITING_MODE_SELECTION');
            speakAssistant(
              language === 'hi'
                ? 'Aap camera vision ke saath navigation chahte hain ya sirf voice directions ke saath?'
                : 'Would you like navigation with camera vision or voice guidance only?'
            );
            break;
          }
          updateDialogState('IDLE');
          if (navMode === 'camera') {
            if (setActiveCameraUser) setActiveCameraUser('vision');
          } else {
            if (setActiveCameraUser) setActiveCameraUser(null);
          }
          startNavigation();
          triggerHapticFeedback(HAPTIC_PATTERNS.STEP);
          const response = buildVoiceAssistantResponse(
            VOICE_INTENTS.START_NAVIGATION,
            {},
            language
          );
          speakAssistant(response);
          break;
        }

        case VOICE_INTENTS.PAUSE_NAVIGATION: {
          pauseNavigation();
          const response = buildVoiceAssistantResponse(
            VOICE_INTENTS.PAUSE_NAVIGATION,
            {},
            language
          );
          speakAssistant(response);
          break;
        }

        case VOICE_INTENTS.RESUME_NAVIGATION: {
          resumeNavigation();
          const response = buildVoiceAssistantResponse(
            VOICE_INTENTS.RESUME_NAVIGATION,
            {},
            language
          );
          speakAssistant(response);
          break;
        }

        case VOICE_INTENTS.REPEAT_INSTRUCTION: {
          const currentInst = repeatCurrentInstruction();
          if (currentInst) {
            speakAssistant(currentInst);
          } else {
            speakAssistant(
              language === 'hi'
                ? 'कोई सक्रिय मार्ग निर्देश नहीं मिला।'
                : 'No active route instruction to repeat.'
            );
          }
          break;
        }

        case VOICE_INTENTS.STOP_NAVIGATION: {
          stopNavigation();
          setDialogState('IDLE');
          setPendingLocation(null);
          const response = buildVoiceAssistantResponse(
            VOICE_INTENTS.STOP_NAVIGATION,
            {},
            language
          );
          speakAssistant(response);
          break;
        }

        case VOICE_INTENTS.STATUS_REQUEST: {
          const currentStep = activeRoute?.steps?.[currentStepIndex];
          const response = buildVoiceAssistantResponse(
            VOICE_INTENTS.STATUS_REQUEST,
            {
              currentLocationName: currentLocation?.name,
              destinationName: destinationLocation?.name,
              stepText: currentStep?.instruction || 'Follow route line',
            },
            language
          );
          speakAssistant(response);
          break;
        }

        case VOICE_INTENTS.NEXT_CHECKPOINT: {
          // Find next checkpoint along route
          const nextCpName =
            activeRoute?.steps?.find((s) => s.isCheckpoint)?.instruction ||
            destinationLocation?.name;
          const response = buildVoiceAssistantResponse(
            VOICE_INTENTS.NEXT_CHECKPOINT,
            { nextCheckpointName: nextCpName },
            language
          );
          speakAssistant(response);
          break;
        }

        case VOICE_INTENTS.HELP: {
          const response = buildVoiceAssistantResponse(
            VOICE_INTENTS.HELP,
            {},
            language
          );
          speakAssistant(response);
          break;
        }

        case VOICE_INTENTS.UNKNOWN:
        default: {
          const response = buildVoiceAssistantResponse(
            VOICE_INTENTS.UNKNOWN,
            {},
            language
          );
          speakAssistant(response);
          triggerHapticFeedback(HAPTIC_PATTERNS.ERROR);
          break;
        }
      }
    },
    [
      locations,
      navigationState,
      activeRoute,
      currentStepIndex,
      currentLocation,
      destinationLocation,
      startLocation,
      currentCheckpointLocation,
      voiceRate,
      setVoiceRate,
      activeCameraUser,
      setActiveCameraUser,
      nextStep,
      previousStep,
      language,
      setDestinationLocationId,
      startNavigation,
      pauseNavigation,
      resumeNavigation,
      stopNavigation,
      repeatCurrentInstruction,
      speakAssistant,
      updateDialogState,
      updatePendingLocation,
      navMode,
      setNavMode,
    ]
  );

  // Initialize Speech Recognition Instance safely
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.lang = language === 'hi' ? 'hi-IN' : 'en-US';

      recognition.onresult = (event) => {
        const lastResultIndex = event.results.length - 1;
        const speechText = event.results[lastResultIndex][0]?.transcript || '';
        if (speechText.trim()) {
          processCommand(speechText);
        }
      };

      recognition.onerror = (event) => {
        console.warn('Speech recognition event:', event.error);
        if (event.error === 'not-allowed') {
          setMicPermissionError(
            'Microphone access denied. Please allow microphone permissions in browser settings for voice interaction.'
          );
          setIsListening(false);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    } catch (err) {
      console.warn('Speech recognition init error:', err);
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, [language, processCommand]);

  // Start / Stop Microphone
  const toggleListening = useCallback(() => {
    setMicPermissionError(null);

    if (!capabilities.speechRecognition && !window.webkitSpeechRecognition) {
      setMicPermissionError(
        'Speech recognition is not supported in this browser. Please use the accessible buttons below or type your destination.'
      );
      return;
    }

    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      triggerHapticFeedback(HAPTIC_PATTERNS.TAP);
    } else {
      try {
        recognitionRef.current?.start();
        setIsListening(true);
        triggerHapticFeedback(HAPTIC_PATTERNS.TAP);
        speakAssistant(
          language === 'hi'
            ? 'आप कहाँ जाना चाहते हैं?'
            : 'Where would you like to go?'
        );
      } catch (err) {
        console.warn('Recognition start error:', err);
        setMicPermissionError(
          language === 'hi'
            ? 'माइक्रोफ़ोन शुरू नहीं हो सका। कृपया सुनिश्चित करें कि माइक्रोफ़ोन अनुमति दी गई है।'
            : 'Could not start microphone. Please ensure microphone permissions are granted.'
        );
      }
    }
  }, [capabilities.speechRecognition, isListening, language, speakAssistant]);

  // Universal screen tap (anywhere on screen) or keyboard (Spacebar / Alt+V) listener
  // Enables blind users to activate voice navigation without searching for a button
  useEffect(() => {
    const handleUniversalGesture = (e) => {
      // Don't trigger if user is typing into an input/textarea
      if (
        e.target &&
        (e.target.tagName === 'INPUT' ||
          e.target.tagName === 'TEXTAREA' ||
          e.target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.type === 'keydown') {
        if (e.code === 'Space' || (e.altKey && e.key?.toLowerCase() === 'v')) {
          e.preventDefault();
          toggleListening();
        }
      } else if (e.type === 'pointerdown') {
        // If clicking a button, link, or accordion summary, allow normal behavior
        if (
          e.target &&
          (e.target.closest('button') ||
            e.target.closest('a') ||
            e.target.closest('input') ||
            e.target.closest('summary'))
        ) {
          return;
        }
        // Tapping screen background/panel activates voice interaction hands-free
        if (!isListening) {
          toggleListening();
        }
      }
    };

    window.addEventListener('keydown', handleUniversalGesture);
    window.addEventListener('pointerdown', handleUniversalGesture);
    return () => {
      window.removeEventListener('keydown', handleUniversalGesture);
      window.removeEventListener('pointerdown', handleUniversalGesture);
    };
  }, [isListening, toggleListening]);

  // Initial welcome announcement on first mount (subject to browser autoplay policy)
  useEffect(() => {
    if (!initialWelcomeAnnouncedRef.current && capabilities.speechSynthesis) {
      initialWelcomeAnnouncedRef.current = true;
      const timer = setTimeout(() => {
        announceVoice(
          language === 'hi'
            ? 'दृष्टिबाधित वॉइस नेविगेशन में आपका स्वागत है। नेविगेशन शुरू करने के लिए स्क्रीन पर कहीं भी टैप करें या स्पेस दबाएं।'
            : 'Welcome to Blind-First Voice Navigation. Tap anywhere on screen or press Space to start voice navigation.'
        );
      }, 750);
      return () => clearTimeout(timer);
    }
  }, [announceVoice, capabilities.speechSynthesis, language]);

  // Handle manual command submission fallback
  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (manualCommandInput.trim()) {
      processCommand(manualCommandInput.trim(), true);
      setManualCommandInput('');
    }
  };

  return (
    <section
      className="section-card voice-first-card glass-panel"
      aria-labelledby="voice-assistant-heading"
      style={{
        border: '3px solid var(--accent-accessible)',
        borderRadius: 'var(--border-radius-md)',
        backgroundColor: 'var(--bg-surface-elevated)',
        padding: '1.25rem',
      }}
    >
      <div className="section-header">
        <h2 id="voice-assistant-heading" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <Volume2 size={24} color="var(--accent-accessible)" aria-hidden="true" />
          <span>{language === 'hi' ? 'वॉइस असिस्टेंट एवं नेविगेशन' : 'Blind-First Voice Assistant & Guidance Flow'}</span>
        </h2>
        <span className="phase-notice-badge">
          {language === 'hi' ? 'हैंड्स-फ्री वॉइस नेविगेशन' : 'Hands-Free Interactive Navigation'}
        </span>
      </div>

      {/* Onboarding & Permission Explanation */}
      <div
        role="region"
        aria-label="Voice interaction onboarding instructions"
        style={{
          padding: '0.85rem 1rem',
          backgroundColor: 'var(--bg-surface)',
          borderRadius: 'var(--border-radius-sm)',
          borderLeft: '4px solid var(--accent-accessible)',
          fontSize: '0.9rem',
          lineHeight: '1.5',
          marginBottom: '1rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
          <Info size={18} color="var(--accent-accessible)" aria-hidden="true" />
          <strong>{language === 'hi' ? 'गैर-दृश्य नेविगेशन निर्देश एवं सहायता' : 'Blind-First Universal Voice Activation'}</strong>
        </div>
        <p>
          {language === 'hi' ? (
            <>
              स्क्रीन देखने या माइक बटन ढूंढने की आवश्यकता नहीं है। स्क्रीन पर कहीं भी टैप करें या{' '}
              <kbd style={{ padding: '0.15rem 0.4rem', borderRadius: '4px', backgroundColor: '#222' }}>Space</kbd>{' '}
              दबाकर बोलें "नेविगेशन शुरू करें"। आप कैमरा विज़न या सिर्फ वॉइस गाइडेंस चुन सकते हैं।
            </>
          ) : (
            <>
              You do not need to look at the screen or find a microphone button. Tap anywhere on the screen or press{' '}
              <kbd style={{ padding: '0.15rem 0.4rem', borderRadius: '4px', backgroundColor: '#222' }}>Space</kbd>{' '}
              and say "Start navigation". You can choose navigation with camera vision or voice guidance only.
            </>
          )}
        </p>
        <div style={{ marginTop: '0.5rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
          {language === 'hi'
            ? 'तकनीकी सीमा: वेब ब्राउज़र सुरक्षा नीतियां बंद वेबसाइट को स्वचालित खोलने या 24x7 बैकग्राउंड वेक-वर्ड सुनने की अनुमति नहीं देती हैं।'
            : 'Browser limitation notice: Web standards prevent background wake-words or auto-opening closed websites without an initial user tap.'}
        </div>
      </div>

      {/* Permission or Support Error Banner */}
      {micPermissionError && (
        <div
          role="alert"
          style={{
            padding: '0.85rem 1rem',
            backgroundColor: 'var(--accent-danger-bg)',
            border: '2px solid var(--accent-danger)',
            borderRadius: 'var(--border-radius-sm)',
            fontSize: '0.9rem',
            marginBottom: '1rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem',
          }}
        >
          <ShieldAlert size={22} color="var(--accent-danger)" aria-hidden="true" />
          <div>
            <strong>{language === 'hi' ? 'माइक्रोफ़ोन सूचना: ' : 'Microphone Notice: '}</strong>
            <span>{micPermissionError}</span>
          </div>
        </div>
      )}

      {/* Camera Vision Mode & Live Obstacle Awareness Status */}
      <div
        role="region"
        aria-label="Camera Vision Status"
        style={{
          padding: '0.85rem 1.15rem',
          borderRadius: 'var(--border-radius-sm)',
          backgroundColor: navMode === 'camera' ? 'rgba(0, 229, 255, 0.08)' : 'rgba(255, 179, 0, 0.08)',
          border: `2px solid ${navMode === 'camera' ? 'var(--accent-accessible)' : 'var(--accent-warning)'}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          flexWrap: 'wrap',
          marginBottom: '1rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {navMode === 'camera' ? (
            <Eye size={22} color="var(--accent-accessible)" aria-hidden="true" />
          ) : (
            <EyeOff size={22} color="var(--accent-warning)" aria-hidden="true" />
          )}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '50%',
                  backgroundColor: navMode === 'camera' ? 'var(--accent-accessible)' : 'var(--accent-warning)',
                  boxShadow: `0 0 8px ${navMode === 'camera' ? 'var(--accent-accessible)' : 'var(--accent-warning)'}`,
                }}
                aria-hidden="true"
              />
              <strong style={{ fontSize: '0.98rem', color: 'var(--text-primary)' }}>
                {navMode === 'camera'
                  ? (language === 'hi' ? '📷 कैमरा विज़न सक्रिय (बाधा निगरानी चालू)' : 'Camera Vision: Active (Monitoring Pathway)')
                  : (language === 'hi' ? '🎙️ वॉइस-ओनली मोड (कैमरा बाधा चेतावनी बंद)' : 'Voice-Only Mode (Camera Alerts Off)')}
              </strong>
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
              {navMode === 'camera'
                ? (language === 'hi'
                    ? 'कैमरा रास्ते की बाधाओं को स्कैन करता है और आवश्यकता पड़ने पर चेतावनी बोलता है।'
                    : 'Camera detects pathway obstacles and speaks hazard warnings.')
                : (language === 'hi'
                    ? 'बैटरी बचत हेतु कैमरा बंद है। केवल टर्न-बाय-टर्न दिशा-निर्देश बोले जाएंगे।'
                    : 'Camera standby to conserve battery. Spoken navigation guidance only.')}
            </div>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            const nextMode = navMode === 'camera' ? 'voice' : 'camera';
            setNavMode(nextMode);
            if (nextMode === 'camera') {
              setActiveCameraUser('vision');
              announceVoice(
                language === 'hi' ? 'कैमरा विज़न चालू किया गया।' : 'Camera vision activated.',
                true
              );
            } else {
              setActiveCameraUser(null);
              announceVoice(
                language === 'hi' ? 'वॉइस-ओनली मोड। कैमरा बंद किया गया।' : 'Voice-only mode. Camera turned off.',
                true
              );
            }
          }}
          style={{ fontSize: '0.85rem', padding: '0.45rem 0.85rem', fontWeight: 700 }}
          aria-label={
            navMode === 'camera'
              ? (language === 'hi' ? 'कैमरा बंद करें (वॉइस-ओनली मोड)' : 'Turn Camera Off (Switch to Voice-Only)')
              : (language === 'hi' ? 'कैमरा विज़न चालू करें' : 'Turn Camera On (Enable Obstacle Detection)')
          }
        >
          {navMode === 'camera'
            ? (language === 'hi' ? 'कैमरा बंद करें' : 'Turn Camera Off')
            : (language === 'hi' ? 'कैमरा चालू करें' : 'Turn Camera On')}
        </button>
      </div>

      {/* Giant Accessible Microphone Button & Status - Primary Action */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '1rem',
          margin: '1rem 0',
        }}
      >
        <button
          type="button"
          onClick={toggleListening}
          aria-pressed={isListening}
          aria-label={
            isListening
              ? (language === 'hi' ? 'वॉइस नेविगेशन रोकें' : 'Stop voice navigation. Microphone currently active.')
              : (language === 'hi' ? 'वॉइस नेविगेशन शुरू करें (Start voice interaction)' : 'Start Voice Navigation. Start voice interaction. Tap or press Space to speak your destination.')
          }
          className={`btn ${isListening ? 'btn-danger mic-btn-pulse-active' : 'btn-primary mic-btn-pulse-idle'}`}
          style={{
            minWidth: '220px',
            padding: '0.85rem 1.75rem',
            borderRadius: '9999px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.75rem',
            fontSize: '1.15rem',
            fontWeight: 700,
            transition: 'all 0.2s ease',
            cursor: 'pointer',
            boxShadow: '0 4px 14px rgba(0, 0, 0, 0.25)',
          }}
        >
          {isListening ? (
            <>
              <MicOff size={28} aria-hidden="true" />
              <span>{language === 'hi' ? 'वॉइस नेविगेशन रोकें' : 'Stop Voice Navigation'}</span>
            </>
          ) : (
            <>
              <Mic size={28} aria-hidden="true" />
              <span>{language === 'hi' ? 'वॉइस नेविगेशन शुरू करें' : 'Start Voice Navigation'}</span>
            </>
          )}
        </button>

        <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem' }}>
          {isListening && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', height: '24px' }} aria-hidden="true">
              <span className="wave-bar" />
              <span className="wave-bar" />
              <span className="wave-bar" />
              <span className="wave-bar" />
              <span className="wave-bar" />
            </div>
          )}
          <strong style={{ fontSize: '1.05rem', display: 'block' }}>
            {isListening
              ? (language === 'hi' ? '🎙️ सुन रहा हूँ... बोलिए' : '🎙️ Listening... Speak your destination')
              : (language === 'hi' ? 'माइक बटन दबाएं या Space कुंजी दबाएं' : 'Tap Button or Press Space to Speak')}
          </strong>
          <small style={{ color: 'var(--text-muted)' }}>
            {language === 'hi' ? 'कीबोर्ड शॉर्टकट: Spacebar या Alt+V' : 'Keyboard shortcut: Spacebar or Alt+V'}
          </small>
        </div>

        {/* Emergency Stop Navigation Control (Always visible & 1-tap accessible during active navigation) */}
        {isNavigating && (
          <div style={{ width: '100%', maxWidth: '380px', marginTop: '0.25rem' }}>
            <button
              type="button"
              onClick={() => {
                triggerHapticFeedback(HAPTIC_PATTERNS.DANGER);
                stopNavigation();
                announceVoice(
                  language === 'hi'
                    ? 'आपातकालीन रोक: नेविगेशन रोक दिया गया है और रूट रद्द कर दिया गया है।'
                    : 'Emergency Stop: Navigation session ended. Route cleared.',
                  true
                );
              }}
              className="btn btn-danger"
              style={{
                width: '100%',
                minHeight: '50px',
                fontSize: '1.08rem',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.65rem',
                borderRadius: 'var(--border-radius-sm)',
                border: '3px solid #ff4444',
                boxShadow: '0 4px 16px rgba(255, 68, 68, 0.4)',
                cursor: 'pointer',
              }}
              aria-label={language === 'hi' ? 'आपातकालीन नेविगेशन रोकें' : 'Emergency Stop Navigation. 1-tap cancel.'}
            >
              <Square size={20} aria-hidden="true" fill="currentColor" />
              <span>{language === 'hi' ? '🛑 आपातकालीन रोक (Stop Navigation)' : '🛑 Emergency Stop Navigation'}</span>
            </button>
          </div>
        )}

        {/* Quick Voice Actions & Accessibility Preferences */}
        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', justifyContent: 'center', marginTop: '0.25rem' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setIsSavedModalOpen(true)}
            style={{ fontSize: '0.88rem', padding: '0.45rem 0.9rem', borderRadius: '20px', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
            aria-label={language === 'hi' ? 'सहेजे गए गंतव्य देखें' : 'View saved destinations'}
          >
            <Star size={16} color="var(--accent-warning)" fill="var(--accent-warning)" aria-hidden="true" />
            <span>{language === 'hi' ? 'सहेजे गए गंतव्य' : 'Saved Destinations'}</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              speakAssistant(
                language === 'hi'
                  ? 'दृष्टिबाधित वॉइस नेविगेशन में आपका स्वागत है। माइक बटन दबाएं और गंतव्य बताएं, जैसे: "रूम 103 ले चलो", "सहेजे गए गंतव्य", "नेविगेशन रोको", या "मैं कहाँ हूँ"।'
                  : 'Welcome to Blind-First Voice Navigation. Tap the microphone and say a destination like "Take me to Room 103", "Saved destinations", "Pause", or "Where am I".'
              );
            }}
            style={{ fontSize: '0.88rem', padding: '0.45rem 0.9rem', borderRadius: '20px', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
            aria-label={language === 'hi' ? 'सहायता एवं निर्देश सुनें' : 'Hear spoken help instructions'}
          >
            <HelpCircle size={16} aria-hidden="true" />
            <span>{language === 'hi' ? 'सहायता एवं निर्देश' : 'Spoken Help'}</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              const nextLang = language === 'en' ? 'hi' : 'en';
              setLanguage(nextLang);
              announceVoice(
                nextLang === 'hi' ? 'भाषा बदलकर हिंदी कर दी गई है।' : 'Language switched to English.',
                true
              );
            }}
            style={{ fontSize: '0.88rem', padding: '0.45rem 0.9rem', borderRadius: '20px', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
            aria-label={language === 'en' ? 'Switch to Hindi language' : 'Switch to English language'}
          >
            <Languages size={16} aria-hidden="true" />
            <span>{language === 'en' ? 'HI (हिंदी)' : 'EN (English)'}</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={activateAndTestAudio}
            style={{ fontSize: '0.88rem', padding: '0.45rem 0.9rem', borderRadius: '20px', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
            aria-label={`Verify voice audio output. Engine status: ${audioEngineStatus}.`}
            title={`Audio Engine: ${audioEngineStatus}. Tap to play test utterance.`}
          >
            <Volume2 size={16} color="var(--accent-accessible)" aria-hidden="true" />
            <span>{language === 'hi' ? 'ऑडियो टेस्ट' : 'Test Audio'}</span>
          </button>
        </div>
      </div>

      {/* Saved Destinations Modal */}
      <SavedDestinationsModal isOpen={isSavedModalOpen} onClose={() => setIsSavedModalOpen(false)} />

      {/* Live Assistant Audio & Screen Reader Output Card */}
      <div
        role="status"
        aria-live="assertive"
        style={{
          padding: '1rem 1.25rem',
          backgroundColor: 'var(--bg-surface)',
          border: '2px solid var(--border-prominent)',
          borderRadius: 'var(--border-radius-sm)',
          marginBottom: '1rem',
        }}
      >
        <div style={{ fontSize: '0.82rem', textTransform: 'uppercase', color: 'var(--accent-accessible)', fontWeight: 800 }}>
          {language === 'hi' ? 'सहायक प्रतिक्रिया (बोली गई):' : 'Spoken Assistant Response:'}
        </div>
        <div style={{ fontSize: '1.1rem', fontWeight: 700, margin: '0.35rem 0', color: 'var(--text-primary)' }}>
          "{assistantMessage}"
        </div>
        {transcript && (
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
            {language === 'hi' ? 'अंतिम सुना गया:' : 'Last heard:'} <em>"{transcript}"</em>
          </div>
        )}
      </div>

      {/* Accessible Non-Voice Fallback Input */}
      <div style={{ marginBottom: '1rem' }}>
        <form onSubmit={handleManualSubmit} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <label htmlFor="manual-voice-input" className="visually-hidden">
            {language === 'hi' ? 'कमांड या गंतव्य टाइप करें' : 'Type command or destination'}
          </label>
          <div style={{ position: 'relative', flex: 1 }}>
            <input
              id="manual-voice-input"
              type="text"
              className="accessible-input"
              placeholder={
                language === 'hi'
                  ? 'वैकल्पिक टाइप इनपुट (जैसे "Room 103", "Start", "Status")'
                  : 'Non-voice fallback: type command (e.g. "Room 103", "Start", "Status")'
              }
              value={manualCommandInput}
              onChange={(e) => setManualCommandInput(e.target.value)}
              style={{ width: '100%', padding: '0.55rem 0.85rem' }}
            />
          </div>
          <button
            type="submit"
            className="btn btn-secondary"
            style={{ padding: '0.55rem 1rem' }}
            aria-label={language === 'hi' ? 'टाइप किया गया कमांड भेजें' : 'Submit typed command'}
          >
            <Keyboard size={18} aria-hidden="true" style={{ marginRight: '0.35rem' }} />
            <span>{language === 'hi' ? 'भेजें' : 'Send'}</span>
          </button>
        </form>
      </div>

      {/* Quick Simulated Voice Commands for Automated Testing & No-Mic Environments - Collapsed by default */}
      <details
        className="advanced-tools-accordion"
        style={{
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--border-radius-sm)',
          padding: '0.65rem 0.85rem',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
          <Sparkles size={16} aria-hidden="true" style={{ verticalAlign: 'middle', marginRight: '0.35rem' }} />
          {language === 'hi'
            ? 'डेमो / टेस्ट वॉइस कमांड सिमुलेशन (उन्नत)'
            : 'Simulate Voice Commands (1-Tap Testing & Demonstration)'}
        </summary>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.75rem' }}>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: '0.85rem', padding: '0.4rem 0.75rem' }}
            onClick={() => processCommand('Take me to Room 103', true)}
            aria-label="Simulate voice command: Take me to Room 103"
          >
            "Take me to Room 103"
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: '0.85rem', padding: '0.4rem 0.75rem' }}
            onClick={() => processCommand('Yes', true)}
            aria-label="Simulate voice command: Yes, confirm calculation"
          >
            "Yes (Confirm)"
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: '0.85rem', padding: '0.4rem 0.75rem' }}
            onClick={() => processCommand('Start navigation', true)}
            aria-label="Simulate voice command: Start navigation"
          >
            <Play size={14} aria-hidden="true" style={{ marginRight: '0.25rem' }} />
            "Start Navigation"
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: '0.85rem', padding: '0.4rem 0.75rem' }}
            onClick={() => processCommand('Camera vision', true)}
            aria-label="Simulate voice command: Camera vision"
          >
            "Camera vision"
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: '0.85rem', padding: '0.4rem 0.75rem' }}
            onClick={() => processCommand('Voice only', true)}
            aria-label="Simulate voice command: Voice only"
          >
            "Voice only"
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: '0.85rem', padding: '0.4rem 0.75rem' }}
            onClick={() => processCommand('Camera ke saath', true)}
            aria-label="Simulate voice command: Camera ke saath"
          >
            "Camera ke saath (Hindi)"
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: '0.85rem', padding: '0.4rem 0.75rem' }}
            onClick={() => processCommand('Sirf voice', true)}
            aria-label="Simulate voice command: Sirf voice"
          >
            "Sirf voice (Hindi)"
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: '0.85rem', padding: '0.4rem 0.75rem' }}
            onClick={() => processCommand('Repeat instruction', true)}
            aria-label="Simulate voice command: Repeat instruction"
          >
            <RotateCcw size={14} aria-hidden="true" style={{ marginRight: '0.25rem' }} />
            "Repeat Instruction"
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: '0.85rem', padding: '0.4rem 0.75rem' }}
            onClick={() => processCommand('Status', true)}
            aria-label="Simulate voice command: Status inquiry"
          >
            "Status Inquiry"
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: '0.85rem', padding: '0.4rem 0.75rem' }}
            onClick={() => processCommand('Turn right', true)}
            aria-label="Simulate voice command: Turn right"
          >
            "Turn Right"
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: '0.85rem', padding: '0.4rem 0.75rem' }}
            onClick={() => processCommand('Turn left', true)}
            aria-label="Simulate voice command: Turn left"
          >
            "Turn Left"
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: '0.85rem', padding: '0.4rem 0.75rem' }}
            onClick={() => processCommand('Find the nearest accessible exit', true)}
            aria-label="Simulate voice command: Find nearest accessible exit"
          >
            "Find Accessible Exit"
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: '0.85rem', padding: '0.4rem 0.75rem' }}
            onClick={() => processCommand('Repeat obstacle warning', true)}
            aria-label="Simulate voice command: Repeat obstacle warning"
          >
            "Repeat Obstacle Warning"
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: '0.85rem', padding: '0.4rem 0.75rem' }}
            onClick={() => processCommand('What do you detect?', true)}
            aria-label="Simulate voice command: What do you detect?"
          >
            "What Do You Detect?"
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: '0.85rem', padding: '0.4rem 0.75rem' }}
            onClick={() => processCommand('Start camera vision', true)}
            aria-label="Simulate voice command: Start camera vision"
          >
            "Start Camera Vision"
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: '0.85rem', padding: '0.4rem 0.75rem' }}
            onClick={() => processCommand('Help', true)}
            aria-label="Simulate voice command: Help"
          >
            <HelpCircle size={14} aria-hidden="true" style={{ marginRight: '0.25rem' }} />
            "Help"
          </button>
        </div>
      </details>
    </section>
  );
}
