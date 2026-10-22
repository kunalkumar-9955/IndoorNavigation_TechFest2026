/**
 * Lightweight Localization Dictionary & Navigation Instruction Translator
 * Supported languages: English ('en', default) and Hindi ('hi').
 */

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', speechLang: 'en-US' },
  { code: 'hi', label: 'हिंदी (Hindi)', speechLang: 'hi-IN' },
];

export const TRANSLATIONS = {
  en: {
    // Header & Meta
    appTitle: 'Indoor Navigation for the Visually Impaired',
    phaseBadge: 'Phase 4 Complete Prototype • Sample Map Data',
    skipLink: 'Skip to main navigation content',
    demoDisclaimer: 'Demo environment with illustrative sample building data. Real deployments require surveyed architectural maps and physically verified QR checkpoint plaques.',

    // Navigation Tabs
    tabDashboard: 'Dashboard',
    tabIndoorMap: 'Indoor Map',
    tabSettings: 'Settings',

    // Status Panel
    statusPanelTitle: 'Current Navigation Status',
    buildingAndFloor: 'Building & Floor',
    startLocation: 'Start Location (Initial Departure)',
    verifiedCheckpoint: 'Current Verified Checkpoint',
    targetDestination: 'Target Destination',
    lifecycleHeader: 'Navigation Session Lifecycle',
    routingProfileHeader: 'Accessibility Profile',

    // Lifecycle States
    stateRouteReady: 'Route Calculated & Ready',
    stateRouteReadySub: 'Press Start Voice Guidance to begin',
    stateNavigating: 'Navigating',
    stateNavigatingSub: 'Voice guidance in progress',
    statePaused: 'Guidance Paused',
    statePausedSub: 'Press resume to continue directions',
    stateCheckpointVerified: 'Checkpoint Verified • Route Updated',
    stateCheckpointVerifiedSub: 'Position verified at QR checkpoint',
    stateDestinationReached: '🎉 Destination Reached',
    stateDestinationReachedSub: 'You have arrived at your destination',
    stateStopped: 'Navigation Stopped',
    stateStoppedSub: 'Navigation session ended',
    stateError: 'Route Error / Unreachable',
    stateErrorSub: 'No accessible path found',
    stateNoRoute: 'No Route Selected',
    stateNoRouteSub: 'Please select a starting point and destination',

    // Guidance Toolbar Controls
    startVoice: 'Start Voice Guidance',
    stopVoice: 'Stop Guidance',
    pauseVoice: 'Pause Voice',
    resumeVoice: 'Resume Voice',
    repeatInstruction: 'Repeat Step',
    prevStep: 'Previous Step',
    nextStep: 'Next Step',

    // Arrival Banner
    arrivalBannerTitle: '🎉 Destination Arrival Confirmed!',
    arrivalBannerBody: 'You have safely reached your destination checkpoint.',

    // Location Selector
    startingDeparture: 'Starting Departure Point:',
    chooseStarting: '-- Choose Starting Point --',
    targetDestinationLabel: 'Target Destination Location:',
    chooseDestination: '-- Choose Destination Point --',
    swapLocations: 'Swap Start and Destination',
    accessibilityProfile: 'Accessibility Profile:',
    wheelchairStepFree: 'Wheelchair Step-Free',
    standardNavigable: 'Standard Navigable',
    pathfindingAlgorithm: 'Pathfinding Algorithm:',

    // QR Checkpoint Panel
    qrScannerHeading: 'QR Checkpoint Scanner & Route Recalculator',
    qrPayloadLabel: 'Manual QR Payload Testing & Fallback:',
    validateCheckpoint: 'Validate Checkpoint',
    quickPayloads: 'Quick Test Checkpoint Payloads:',
    checkpointValidated: 'Checkpoint Validated & Route Recalculated',
    checkpointRejected: 'Checkpoint Rejected',

    // Settings
    settingsHeading: 'Accessibility & Display Preferences',
    colorTheme: 'Visual Color Theme:',
    fontSize: 'Text Scaling & Typography Size:',
    reducedMotion: 'Reduced Motion Animations:',
    motionReduced: 'Reduced (Animations Disabled)',
    motionStandard: 'Standard Smooth Motion',
    speechRate: 'Voice Guidance Speed Rate:',
    speechVolume: 'Voice Guidance Volume Level:',
    languageLabel: 'Application Language / भाषा:',

    // Header & Meta
    onlineStatus: 'Online',
    offlineStatus: 'Offline (Local Shell Cache)',
    offlineNotice: 'Running in offline mode. Local map data and navigation are fully accessible offline.',
    themeDark: 'Theme: Dark',
    themeLight: 'Theme: Light',
    themeHighContrast: 'Theme: High Contrast',
    installApp: 'Install App',
    installAppAria: 'Install Mobile App or View PWA Installation Guide',
    voiceStatusReady: 'Voice: Ready',
    voiceStatusUnavailable: 'Voice: Unavailable',

    // Voice Assistant Hero
    startVoiceNav: 'Start Voice Navigation',
    stopVoiceNav: 'Stop Voice Navigation',
    voicePromptGreeting: 'What destination would you like to go to?',
    listeningPrompt: 'Listening... State your destination e.g. "Take me to Room 103"',
    tapToSpeak: 'Tap Microphone or Press Spacebar to Speak',
    nonVisualNotice: 'Voice-First Navigation: You do not need to look at the screen.',
    nonVisualSubtext: 'Tap the large microphone or press Spacebar. Say your destination clearly.',

    // Navigation Tabs
    tabVision: 'AI Camera Vision',

    // Advanced & Demo Tools
    advancedToolsTitle: 'Advanced / Demo Tools & Technical Controls',
    advancedToolsDesc: 'Secondary utilities for developer diagnostics, manual location selectors, QR payloads, and testing.',
    simulateVoiceTitle: 'Simulate Voice Commands (1-Tap Testing):',
    simulateVisionTitle: 'Demo Simulation Presets (Quick Verification & Testing):',
  },

  hi: {
    // Header & Meta
    appTitle: 'दृष्टिबाधितों के लिए इनडोर नेविगेशन',
    phaseBadge: 'फेज 4 सम्पूर्ण प्रोटोटाइप • नमूना डेटा',
    skipLink: 'मुख्य नेविगेशन सामग्री पर जाएं',
    demoDisclaimer: 'नमूना भवन डेटा के साथ प्रदर्शन वातावरण। वास्तविक उपयोग के लिए सर्वेक्षण किए गए नक्शे और क्यूआर कोड आवश्यक हैं।',

    // Navigation Tabs
    tabDashboard: 'डैशबोर्ड',
    tabVision: 'कैमरा विज़न',
    tabIndoorMap: 'इनडोर मैप',
    tabSettings: 'सेटिंग्स',

    // Status Panel
    statusPanelTitle: 'वर्तमान नेविगेशन स्थिति',
    buildingAndFloor: 'भवन और मंजिल',
    startLocation: 'प्रारंभिक प्रस्थान स्थान',
    verifiedCheckpoint: 'वर्तमान सत्यापित चेकपॉइंट',
    targetDestination: 'लक्षित गंतव्य',
    lifecycleHeader: 'नेविगेशन सत्र जीवनचक्र',
    routingProfileHeader: 'सुगमता प्रोफ़ाइल',

    // Lifecycle States
    stateRouteReady: 'मार्ग तैयार है',
    stateRouteReadySub: 'शुरू करने के लिए आवाज मार्गदर्शन दबाएं',
    stateNavigating: 'नेविगेशन जारी है',
    stateNavigatingSub: 'आवाज मार्गदर्शन सक्रिय है',
    statePaused: 'मार्गदर्शन रुका हुआ',
    statePausedSub: 'जारी रखने के लिए फिर से शुरू करें',
    stateCheckpointVerified: 'चेकपॉइंट सत्यापित • मार्ग अपडेट हुआ',
    stateCheckpointVerifiedSub: 'क्यूआर चेकपॉइंट पर स्थिति की पुष्टि हुई',
    stateDestinationReached: '🎉 गंतव्य पर पहुंच गए',
    stateDestinationReachedSub: 'आप अपने गंतव्य पर पहुंच चुके हैं',
    stateStopped: 'नेविगेशन समाप्त',
    stateStoppedSub: 'नेविगेशन सत्र रोक दिया गया है',
    stateError: 'मार्ग त्रुटि / अप्राप्य',
    stateErrorSub: 'कोई सुलभ मार्ग उपलब्ध नहीं है',
    stateNoRoute: 'कोई मार्ग चयनित नहीं',
    stateNoRouteSub: 'कृपया प्रस्थान और गंतव्य स्थान चुनें',

    // Guidance Toolbar Controls
    startVoice: 'आवाज मार्गदर्शन शुरू करें',
    stopVoice: 'मार्गदर्शन रोकें',
    pauseVoice: 'आवाज रोकें',
    resumeVoice: 'आवाज जारी रखें',
    repeatInstruction: 'निर्देश दोहराएं',
    prevStep: 'पिछला कदम',
    nextStep: 'अगला कदम',

    // Arrival Banner
    arrivalBannerTitle: '🎉 गंतव्य आगमन की पुष्टि!',
    arrivalBannerBody: 'आप सफलतापूर्वक अपने गंतव्य चेकपॉइंट पर पहुंच गए हैं।',

    // Location Selector
    startingDeparture: 'प्रारंभिक प्रस्थान स्थान:',
    chooseStarting: '-- प्रस्थान स्थान चुनें --',
    targetDestinationLabel: 'लक्षित गंतव्य स्थान:',
    chooseDestination: '-- गंतव्य स्थान चुनें --',
    swapLocations: 'प्रस्थान और गंतव्य बदलें',
    accessibilityProfile: 'सुगमता प्रोफ़ाइल:',
    wheelchairStepFree: 'व्हीलचेयर स्टेप-फ्री',
    standardNavigable: 'मानक सुगम',
    pathfindingAlgorithm: 'पथ-खोज एल्गोरिदम:',

    // QR Checkpoint Panel
    qrScannerHeading: 'क्यूआर चेकपॉइंट स्कैनर और मार्ग पुनर्गणना',
    qrPayloadLabel: 'मैनुअल क्यूआर परीक्षण और विकल्प:',
    validateCheckpoint: 'चेकपॉइंट सत्यापित करें',
    quickPayloads: 'त्वरित परीक्षण क्यूआर कोड:',
    checkpointValidated: 'चेकपॉइंट सत्यापित और मार्ग पुनर्गणित',
    checkpointRejected: 'चेकपॉइंट अस्वीकृत',

    // Settings
    settingsHeading: 'सुगमता और प्रदर्शन प्राथमिकताएं',
    colorTheme: 'दृश्य रंग थीम:',
    fontSize: 'टेक्स्ट स्केलिंग और फ़ॉन्ट आकार:',
    reducedMotion: 'गति-कम एनिमेशन:',
    motionReduced: 'कम गति (एनिमेशन अक्षम)',
    motionStandard: 'मानक सहज गति',
    speechRate: 'आवाज मार्गदर्शन गति दर:',
    speechVolume: 'आवाज मार्गदर्शन वॉल्यूम स्तर:',
    languageLabel: 'अनुप्रयोग भाषा / Language:',

    // Online / Offline Status
    onlineStatus: 'ऑनलाइन',
    offlineStatus: 'ऑफ़लाइन (स्थानीय कैश सक्रिय)',
    offlineNotice: 'ऑफ़लाइन मोड में चल रहा है। स्थानीय मैप डेटा और नेविगेशन पूरी तरह से ऑफ़लाइन उपलब्ध हैं।',
    themeDark: 'थीम: डार्क',
    themeLight: 'थीम: लाइट',
    themeHighContrast: 'थीम: हाई-कंट्रास्ट',
    installApp: 'ऐप इंस्टॉल',
    installAppAria: 'मोबाइल ऐप इंस्टॉल करें या PWA गाइड देखें',
    voiceStatusReady: 'आवाज़: तैयार',
    voiceStatusUnavailable: 'आवाज़: अनुपलब्ध',

    // Voice Assistant Hero
    startVoiceNav: 'वॉइस नेविगेशन शुरू करें',
    stopVoiceNav: 'वॉइस नेविगेशन रोकें',
    voicePromptGreeting: 'आप किस गंतव्य पर जाना चाहते हैं?',
    listeningPrompt: 'सुन रहा हूँ... अपना गंतव्य बताएं, जैसे "रूम 103 ले चलो"',
    tapToSpeak: 'माइक दबाएं या स्पेसबार दबाकर बोलें',
    nonVisualNotice: 'नेत्रहीन वॉइस नेविगेशन: आपको स्क्रीन देखने की आवश्यकता नहीं है।',
    nonVisualSubtext: 'बड़े माइक बटन पर टैप करें या स्पेसबार दबाएं। अपना गंतव्य स्पष्ट बोलें।',

    // Advanced & Demo Tools
    advancedToolsTitle: 'उन्नत और डेमो टूल्स (तकनीकी नियंत्रण)',
    advancedToolsDesc: 'डेवलपर निरीक्षण, मैन्युअल चयनकर्ता, क्यूआर परीक्षण और नैदानिक लॉग के लिए द्वितीयक उपकरण।',
    simulateVoiceTitle: 'सिम्युलेटेड वॉइस कमांड (त्वरित परीक्षण):',
    simulateVisionTitle: 'डेमो सिमुलेशन प्रीसेट (त्वरित सत्यापन और परीक्षण):',
  },
};

/**
 * Returns translated string for given key in requested language with fallback to English.
 */
export function t(key, lang = 'en') {
  const currentLang = TRANSLATIONS[lang] || TRANSLATIONS.en;
  return currentLang[key] || TRANSLATIONS.en[key] || key;
}

/**
 * Translates structured navigation instruction steps into Hindi or English.
 */
export function formatInstructionText(step, lang = 'en') {
  if (!step) return '';
  if (lang !== 'hi') return step.instructionText;

  // If already at arrival
  if (step.isArrival) {
    return `आप अपने गंतव्य पर पहुंच गए हैं: ${step.locationLabel}।`;
  }

  // Inter-floor transit
  if (step.isFloorChange) {
    if (step.instructionText.includes('Elevator')) {
      return `लिफ्ट 1 द्वारा ${step.floorId} से ${step.nextFloorId} तक जाएं। ${step.nextLocationLabel} पर बाहर निकलें।`;
    }
    if (step.instructionText.includes('Staircase')) {
      return `सावधानी: सीढ़ी A द्वारा ${step.floorId} से ${step.nextFloorId} तक जाएं। स्पर्श चेतावनी पट्टी का ध्यान रखें।`;
    }
    return `${step.floorId} से ${step.nextFloorId} की ओर मंजिल बदलें।`;
  }

  // First step
  if (step.instructionText.startsWith('Start from')) {
    return `${step.locationLabel} से शुरू करें। हॉलवे के साथ ${step.nextLocationLabel} की ओर ${step.distanceMeters} मीटर आगे बढ़ें।`;
  }

  // Directional turns
  if (step.instructionText.includes('turn right')) {
    return `${step.locationLabel} पर, दाएं मुड़ें। ${step.nextLocationLabel} तक ${step.distanceMeters} मीटर आगे बढ़ें।`;
  }
  if (step.instructionText.includes('turn left')) {
    return `${step.locationLabel} पर, बाएं मुड़ें। ${step.nextLocationLabel} तक ${step.distanceMeters} मीटर आगे बढ़ें।`;
  }
  if (step.instructionText.includes('bear slight right')) {
    return `${step.locationLabel} पर, हल्का सा दाएं मुड़ें। ${step.nextLocationLabel} तक ${step.distanceMeters} मीटर आगे बढ़ें।`;
  }
  if (step.instructionText.includes('bear slight left')) {
    return `${step.locationLabel} पर, हल्का सा बाएं मुड़ें। ${step.nextLocationLabel} तक ${step.distanceMeters} मीटर आगे बढ़ें।`;
  }
  if (step.instructionText.includes('straight')) {
    return `${step.locationLabel} से सीधे ${step.nextLocationLabel} की ओर ${step.distanceMeters} मीटर चलें।`;
  }

  return step.instructionText;
}
