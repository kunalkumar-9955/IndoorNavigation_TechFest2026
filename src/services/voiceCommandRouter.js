/**
 * Voice Command Router Service
 * Comprehensive command registry and natural language dispatcher for
 * the Blind-First Indoor Navigation system.
 *
 * Dispatches recognized intents to core application actions (routing, navigation lifecycle,
 * camera vision modes, accessibility preferences, and audio guidance).
 */

export const ROUTER_INTENTS = {
  // General & Onboarding
  HELP: 'HELP',
  WHAT_CAN_I_SAY: 'WHAT_CAN_I_SAY',
  REPEAT_SETUP: 'REPEAT_SETUP',
  CHECK_STATUS: 'CHECK_STATUS',
  CANCEL: 'CANCEL',

  // Destination Selection & Clarification
  SELECT_DESTINATION: 'SELECT_DESTINATION',
  FIND_ACCESSIBLE_EXIT: 'FIND_ACCESSIBLE_EXIT',
  AMBIGUOUS_DESTINATION: 'AMBIGUOUS_DESTINATION',
  LOCATION_NOT_FOUND: 'LOCATION_NOT_FOUND',
  CONFIRM_DESTINATION: 'CONFIRM_DESTINATION',
  CANCEL_DESTINATION: 'CANCEL_DESTINATION',

  // Saved Destinations
  SAVE_DESTINATION: 'SAVE_DESTINATION',
  LIST_SAVED_DESTINATIONS: 'LIST_SAVED_DESTINATIONS',
  NAVIGATE_SAVED_DESTINATION: 'NAVIGATE_SAVED_DESTINATION',
  DELETE_SAVED_DESTINATION: 'DELETE_SAVED_DESTINATION',

  // Mode Selection (Camera Vision vs Voice-Only)
  SELECT_MODE_CAMERA: 'SELECT_MODE_CAMERA',
  SELECT_MODE_VOICE: 'SELECT_MODE_VOICE',
  AMBIGUOUS_MODE: 'AMBIGUOUS_MODE',

  // Turn-by-Turn Navigation Control
  START_NAVIGATION: 'START_NAVIGATION',
  PAUSE_NAVIGATION: 'PAUSE_NAVIGATION',
  RESUME_NAVIGATION: 'RESUME_NAVIGATION',
  STOP_NAVIGATION: 'STOP_NAVIGATION',
  REPEAT_DIRECTION: 'REPEAT_DIRECTION',
  NEXT_INSTRUCTION: 'NEXT_INSTRUCTION',
  PREV_INSTRUCTION: 'PREV_INSTRUCTION',
  WHERE_AM_I: 'WHERE_AM_I',
  DISTANCE_REMAINING: 'DISTANCE_REMAINING',
  TURN_LEFT: 'TURN_LEFT',
  TURN_RIGHT: 'TURN_RIGHT',

  // Camera & Checkpoints
  START_CAMERA_VISION: 'START_CAMERA_VISION',
  STOP_CAMERA_VISION: 'STOP_CAMERA_VISION',
  SCAN_CHECKPOINT: 'SCAN_CHECKPOINT',
  REPEAT_CAMERA_ALERT: 'REPEAT_CAMERA_ALERT',
  WHAT_CAN_YOU_DETECT: 'WHAT_CAN_YOU_DETECT',

  // Accessibility & Recovery
  SPEAK_SLOWER: 'SPEAK_SLOWER',
  SPEAK_FASTER: 'SPEAK_FASTER',
  RESTART_VOICE_CONTROL: 'RESTART_VOICE_CONTROL',

  UNKNOWN: 'UNKNOWN',
};

/**
 * Normalizes speech text: trims, lowercases, strips trailing punctuation,
 * and collapses multiple whitespace.
 * @param {string} text
 * @returns {string}
 */
export function normalizeSpeech(text) {
  if (!text || typeof text !== 'string') return '';
  return text
    .toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=\-_`~()?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Searches building locations for matching destinations with ambiguity detection.
 * If multiple locations match equally (e.g. "lab"), returns ambiguous candidates.
 *
 * @param {string} text - User query
 * @param {Array} locations - Building locations list
 * @returns {{ match: Object|null, ambiguousMatches?: Object[] }}
 */
export function resolveDestinationQuery(text, locations = []) {
  if (!text || !Array.isArray(locations) || locations.length === 0) {
    return { match: null };
  }

  const clean = normalizeSpeech(text);

  // 1. Direct Room Number Match (e.g. "101", "102", "103", "201", "202")
  const roomNumberMatch = clean.match(/\b(10[1-5]|20[1-5])\b/);
  if (roomNumberMatch) {
    const num = roomNumberMatch[1];
    const found = locations.find(
      (loc) =>
        (loc.id || loc.locationId)?.includes(num) ||
        (loc.label || loc.name)?.toLowerCase().includes(num)
    );
    if (found) return { match: found };
  }

  // 2. Ambiguity Check: "lab" matches Room 103 (Assistive Tech Lab) and Room 202 (Computer Lab)
  if (clean.includes('lab') && !clean.includes('tech') && !clean.includes('computer')) {
    const labMatches = locations.filter((loc) =>
      (loc.label || loc.name)?.toLowerCase().includes('lab')
    );
    if (labMatches.length > 1) {
      return { match: null, ambiguousMatches: labMatches };
    }
  }

  // 3. Keyword Mappings
  const KEYWORD_MAP = [
    { keys: ['tech lab', 'assistive lab', 'assistive tech', '103'], id: 'ROOM_103' },
    { keys: ['cafeteria', 'canteen', 'food', 'dining'], id: 'CAFETERIA' },
    { keys: ['reception', 'info desk', 'information desk', 'help desk'], id: 'INFO_DESK' },
    { keys: ['main entrance', 'front entrance', 'lobby', 'front door'], id: 'ENTRANCE_MAIN' },
    { keys: ['seminar hall', 'seminar room', 'room 101', '101'], id: 'ROOM_101' },
    { keys: ['faculty office', 'faculty offices', 'faculty', 'room 102', '102'], id: 'ROOM_102' },
    { keys: ['library', 'central library', 'study room', 'room 201', '201'], id: 'ROOM_201' },
    { keys: ['computer lab', 'it lab', 'room 202', '202'], id: 'ROOM_202' },
    { keys: ['elevator', 'lift'], id: 'ELEVATOR_1' },
    { keys: ['stairs', 'staircase', 'steps'], id: 'STAIRS_1' },
    { keys: ['restroom', 'toilet', 'washroom', 'bathroom'], id: 'RESTROOM_F1' },
  ];

  for (const item of KEYWORD_MAP) {
    for (const key of item.keys) {
      if (clean.includes(key)) {
        const found = locations.find((l) => (l.id || l.locationId) === item.id);
        if (found) return { match: found };
      }
    }
  }

  // 4. General Substring Match across Location Labels & Landmark Info
  for (const loc of locations) {
    const label = (loc.label || loc.name)?.toLowerCase() || '';
    if (label && (clean.includes(label) || label.includes(clean))) {
      return { match: loc };
    }
  }

  return { match: null };
}

/**
 * Routes user speech into a registered intent.
 *
 * @param {string} rawTranscript - Unprocessed speech from speech recognition
 * @param {Array} locations - Building locations
 * @param {Object} [state] - Active context (dialogState, navigationState, etc.)
 * @returns {{ intent: string, params?: Object, rawText: string }}
 */
export function routeVoiceCommand(rawTranscript, locations = [], _state = {}) {
  const clean = normalizeSpeech(rawTranscript);
  if (!clean) {
    return { intent: ROUTER_INTENTS.UNKNOWN, rawText: '' };
  }

  // A. Confirmation & Cancellation
  if (/(cancel destination|choose another destination|change destination)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.CANCEL_DESTINATION, rawText: rawTranscript };
  }

  if (/(cancel|never mind|abort|nahi|नहीं|रद्द|मत करो)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.CANCEL, rawText: rawTranscript };
  }

  // A1. Explicit Camera & Checkpoint Controls
  if (/(start camera vision|start vision|turn on camera|open camera|कैमरा शुरू करें)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.START_CAMERA_VISION, rawText: rawTranscript };
  }

  if (/(stop camera vision|stop vision|turn off camera|close camera|कैमरा बंद करें)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.STOP_CAMERA_VISION, rawText: rawTranscript };
  }

  // A2. Mode Selection (Camera Vision vs Voice-Only)
  if (
    /(camera ke saath|camera ke sath|camera vision|with camera|use camera|कैमरा के साथ|कैमरा विज़न)/i.test(clean) ||
    (_state?.dialogState === 'AWAITING_MODE_SELECTION' && /\b(camera|vision|कैमरा)\b/i.test(clean))
  ) {
    return { intent: ROUTER_INTENTS.SELECT_MODE_CAMERA, rawText: rawTranscript };
  }

  if (
    /(sirf voice|voice only|voice guidance only|voice directions|without camera|just voice|सिर्फ वॉइस|केवल वॉइस|सिर्फ आवाज़)/i.test(clean) ||
    (_state?.dialogState === 'AWAITING_MODE_SELECTION' && /\b(voice|audio|directions|sound|वॉइस|आवाज़)\b/i.test(clean))
  ) {
    return { intent: ROUTER_INTENTS.SELECT_MODE_VOICE, rawText: rawTranscript };
  }

  if (_state?.dialogState === 'AWAITING_MODE_SELECTION') {
    return { intent: ROUTER_INTENTS.AMBIGUOUS_MODE, rawText: rawTranscript };
  }

  // A3. General Confirmation
  if (/(yes|yeah|yep|confirm|proceed|affirmative|हाँ|हां|सही|ठीक है|करो)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.CONFIRM_DESTINATION, rawText: rawTranscript };
  }

  // B. General & Onboarding
  if (/(what can i say|help|commands|options|क्या कहूँ|सहायता|मदद)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.HELP, rawText: rawTranscript };
  }

  if (/(repeat setup|repeat instructions|how to use|शुरुआती निर्देश|निर्देश दोहराएं)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.REPEAT_SETUP, rawText: rawTranscript };
  }

  if (/(check system status|system status|check status|where are we|status|स्थिति)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.CHECK_STATUS, rawText: rawTranscript };
  }

  if (/(scan checkpoint|qr scan|scan qr|चेकपॉइंट स्कैन)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.SCAN_CHECKPOINT, rawText: rawTranscript };
  }

  if (/(repeat obstacle warning|repeat warning|repeat last camera alert|repeat camera alert|repeat alert|last alert|अलर्ट दोहराएं|बाधा चेतावनी|चेतावनी दोहराएं)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.REPEAT_CAMERA_ALERT, rawText: rawTranscript };
  }

  if (/(what do you detect|what can you detect|what do you see|what is in front of me|what is ahead|supported objects|detectable obstacles|आप क्या पहचान सकते हैं|क्या दिख रहा है|सामने क्या है)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.WHAT_CAN_YOU_DETECT, rawText: rawTranscript };
  }

  // D. Turn Instructions
  if (/(turn left|take a left|go left|take left|बाएं मुड़ें|बायें मुड़ें|बाएं घूमें|बायें घूमें|बाएं|बायें)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.TURN_LEFT, rawText: rawTranscript };
  }

  if (/(turn right|take a right|go right|take right|दाएं मुड़ें|दायें मुड़ें|दाएं घूमें|दायें घूमें|दाएं|दायें)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.TURN_RIGHT, rawText: rawTranscript };
  }

  // E. Accessibility & Rate Adjustments
  if (/(speak more slowly|speak slower|slow down|धीमी गति)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.SPEAK_SLOWER, rawText: rawTranscript };
  }

  if (/(speak faster|speed up|तेज़ गति)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.SPEAK_FASTER, rawText: rawTranscript };
  }

  if (/(restart voice control|reset voice|वॉइस नियंत्रण पुनरारंभ)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.RESTART_VOICE_CONTROL, rawText: rawTranscript };
  }

  // F. Accessible Exit Finder
  if (/(find the nearest accessible exit|nearest accessible exit|accessible exit|find exit|emergency exit|निकटतम निकास)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.FIND_ACCESSIBLE_EXIT, rawText: rawTranscript };
  }

  // G. Turn-by-Turn Navigation Control
  if (
    /(start navigation|begin navigation|start guidance|let's go|शुरू करें|नेविगेशन प्रारंभ)/i.test(clean) ||
    /^(start|begin)$/i.test(clean)
  ) {
    return { intent: ROUTER_INTENTS.START_NAVIGATION, rawText: rawTranscript };
  }

  if (/(pause navigation|pause guidance|pause|hold on|रुको|रुकें)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.PAUSE_NAVIGATION, rawText: rawTranscript };
  }

  if (/(resume navigation|resume guidance|resume|continue|जारी रखें|आगे बढ़ो)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.RESUME_NAVIGATION, rawText: rawTranscript };
  }

  if (/(stop navigation|end navigation|exit navigation|stop|quit|नेविगेशन समाप्त|रोकें)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.STOP_NAVIGATION, rawText: rawTranscript };
  }

  if (/(repeat direction|repeat instruction|repeat step|what next|say again|दोहराएं|फिर से बताएं)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.REPEAT_DIRECTION, rawText: rawTranscript };
  }

  if (/(next instruction|next step|अगला कदम|अगला निर्देश)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.NEXT_INSTRUCTION, rawText: rawTranscript };
  }

  if (/(previous instruction|previous step|पिछला कदम)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.PREV_INSTRUCTION, rawText: rawTranscript };
  }

  if (/(where am i|my current position|current location|मैं कहाँ हूँ)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.WHERE_AM_I, rawText: rawTranscript };
  }

  if (/(how far is the destination|how much of the route is left|how far|distance left|दूरी कितनी बची है)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.DISTANCE_REMAINING, rawText: rawTranscript };
  }

  // G. Saved Destinations Commands
  if (/(list saved destinations|saved destinations|my saved destinations|what are my saved destinations|show saved destinations|सहेजे गए गंतव्य|सेव किए गए गंतव्य)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.LIST_SAVED_DESTINATIONS, rawText: rawTranscript };
  }

  if (/(save this destination|save destination|save as saved destination|गंतव्य सहेजें|सेव करो|सहेजें)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.SAVE_DESTINATION, rawText: rawTranscript };
  }

  if (/(take me to my saved destination|take me to saved destination|navigate to saved destination|go to saved destination|take me to saved|go to saved|saved room|सहेजे गए गंतव्य पर ले चलो)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.NAVIGATE_SAVED_DESTINATION, rawText: rawTranscript };
  }

  if (/(delete saved destination|remove saved destination|सहेजा गया गंतव्य हटाएं)/i.test(clean)) {
    return { intent: ROUTER_INTENTS.DELETE_SAVED_DESTINATION, rawText: rawTranscript };
  }

  // H. Destination Selection
  // Matches "take me to...", "navigate to...", "go to...", or direct room names
  if (
    /(take me to|navigate to|go to|head to|route to|find|ले चलो|जाना है)/i.test(clean) ||
    /\b(room|hall|lab|library|cafeteria|entrance|elevator|stairs)\b/i.test(clean)
  ) {
    const { match, ambiguousMatches } = resolveDestinationQuery(clean, locations);
    if (ambiguousMatches && ambiguousMatches.length > 1) {
      return {
        intent: ROUTER_INTENTS.AMBIGUOUS_DESTINATION,
        params: { candidates: ambiguousMatches },
        rawText: rawTranscript,
      };
    }
    if (match) {
      return {
        intent: ROUTER_INTENTS.SELECT_DESTINATION,
        params: { location: match },
        rawText: rawTranscript,
      };
    }
    return {
      intent: ROUTER_INTENTS.LOCATION_NOT_FOUND,
      params: { query: clean },
      rawText: rawTranscript,
    };
  }

  // Direct location resolution fallback
  const direct = resolveDestinationQuery(clean, locations);
  if (direct.match) {
    return {
      intent: ROUTER_INTENTS.SELECT_DESTINATION,
      params: { location: direct.match },
      rawText: rawTranscript,
    };
  }

  return { intent: ROUTER_INTENTS.UNKNOWN, rawText: rawTranscript };
}
