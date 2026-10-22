/**
 * Voice-First Natural Language Command Parser & Dialog Engine
 * Enables hands-free navigation for blind and visually impaired travelers.
 * Supports destination resolution, confirmation states, guidance controls,
 * and status inquiries in both English and Hindi.
 */

export const VOICE_INTENTS = {
  SELECT_MODE_CAMERA: 'SELECT_MODE_CAMERA',
  SELECT_MODE_VOICE: 'SELECT_MODE_VOICE',
  SELECT_DESTINATION: 'SELECT_DESTINATION',
  CONFIRM_CALCULATION: 'CONFIRM_CALCULATION',
  CANCEL_ACTION: 'CANCEL_ACTION',
  START_NAVIGATION: 'START_NAVIGATION',
  PAUSE_NAVIGATION: 'PAUSE_NAVIGATION',
  RESUME_NAVIGATION: 'RESUME_NAVIGATION',
  REPEAT_INSTRUCTION: 'REPEAT_INSTRUCTION',
  STOP_NAVIGATION: 'STOP_NAVIGATION',
  STATUS_REQUEST: 'STATUS_REQUEST',
  NEXT_CHECKPOINT: 'NEXT_CHECKPOINT',
  HELP: 'HELP',
  UNKNOWN: 'UNKNOWN',
};

/**
 * Fuzzy matches spoken text against building locations.
 * Recognizes room numbers ("101", "103"), titles ("cafeteria", "assistive tech lab"),
 * and keywords ("entrance", "elevator", "restroom").
 *
 * @param {string} text - Spoken user transcript
 * @param {Array} locations - Building location objects
 * @returns {Object|null} Matching location object or null
 */
export function matchLocationFromVoice(text, locations = []) {
  if (!text || !Array.isArray(locations) || locations.length === 0) {
    return null;
  }

  const clean = text.toLowerCase().trim();

  // 1. Direct room number or ID match (e.g. "101", "102", "103", "201", "202")
  const roomNumberMatch = clean.match(/\b(10[1-5]|20[1-5])\b/);
  if (roomNumberMatch) {
    const num = roomNumberMatch[1];
    const found = locations.find(
      (loc) =>
        (loc.id || loc.locationId)?.includes(num) ||
        (loc.label || loc.name)?.toLowerCase().includes(num) ||
        (loc.landmarkInfo || loc.description)?.toLowerCase().includes(num)
    );
    if (found) return found;
  }

  // 2. Exact or substring name/keyword matching
  const KEYWORD_MAPPINGS = [
    { keys: ['tech lab', 'assistive', 'lab 103', '103'], id: 'ROOM_103' },
    { keys: ['cafeteria', 'canteen', 'food', 'dining'], id: 'CAFETERIA' },
    { keys: ['main entrance', 'entrance', 'front door', 'lobby', 'exit'], id: 'ENTRANCE_MAIN' },
    { keys: ['seminar', 'room 101', '101'], id: 'ROOM_101' },
    { keys: ['faculty', 'office', 'room 102', '102'], id: 'ROOM_102' },
    { keys: ['library', 'study', 'room 201', '201'], id: 'ROOM_201' },
    { keys: ['computer lab', 'it lab', 'room 202', '202'], id: 'ROOM_202' },
    { keys: ['elevator', 'lift'], id: 'ELEVATOR_1' },
    { keys: ['stairs', 'staircase'], id: 'STAIRS_1' },
    { keys: ['restroom', 'toilet', 'washroom', 'bathroom'], id: 'RESTROOM_F1' },
  ];

  for (const mapping of KEYWORD_MAPPINGS) {
    for (const key of mapping.keys) {
      if (clean.includes(key)) {
        const loc = locations.find((l) => (l.id || l.locationId) === mapping.id);
        if (loc) return loc;
      }
    }
  }

  // 3. General substring match across location names and descriptions
  for (const loc of locations) {
    const name = (loc.label || loc.name)?.toLowerCase() || '';
    if (name && (clean.includes(name) || name.includes(clean))) {
      return loc;
    }
  }

  return null;
}

/**
 * Parses user speech transcript into a structured intent with contextual parameters.
 *
 * @param {string} transcript - Recognized speech string
 * @param {Array} locations - Building locations list
 * @param {Object} [context] - Current state (dialogState, navigationState, etc.)
 * @returns {{ intent: string, location?: Object, rawText: string }}
 */
export function parseVoiceCommand(transcript, locations = [], _context = {}) {
  if (!transcript || typeof transcript !== 'string') {
    return { intent: VOICE_INTENTS.UNKNOWN, rawText: '' };
  }

  const text = transcript.toLowerCase().trim();

  // 1. Mode Selection Intents (Camera Vision vs Voice-Only)
  if (
    /(camera ke saath|camera ke sath|camera vision|with camera|use camera|कैमरा के साथ|कैमरा विज़न)/i.test(
      text
    ) ||
    (_context?.dialogState === 'AWAITING_MODE_SELECTION' && /\b(camera|vision|कैमरा)\b/i.test(text))
  ) {
    return { intent: VOICE_INTENTS.SELECT_MODE_CAMERA, rawText: transcript };
  }

  if (
    /(sirf voice|voice only|voice guidance only|voice directions|without camera|just voice|सिर्फ वॉइस|केवल वॉइस|सिर्फ आवाज़)/i.test(
      text
    ) ||
    (_context?.dialogState === 'AWAITING_MODE_SELECTION' && /\b(voice|audio|directions|sound|वॉइस|आवाज़)\b/i.test(text))
  ) {
    return { intent: VOICE_INTENTS.SELECT_MODE_VOICE, rawText: transcript };
  }

  // 2. Confirmation / Cancellation Intents
  if (
    /(yes|yeah|yep|confirm|proceed|calculate|\bok\b|sure|affirmative|हाँ|हां|सही|ठीक है|करो)/i.test(
      text
    )
  ) {
    return { intent: VOICE_INTENTS.CONFIRM_CALCULATION, rawText: transcript };
  }
  if (
    /(no|nope|cancel|never mind|abort|don't|nahi|नहीं|रद्द|मत करो)/i.test(
      text
    )
  ) {
    return { intent: VOICE_INTENTS.CANCEL_ACTION, rawText: transcript };
  }

  // 3. Navigation Control Intents
  if (
    /(start navigation|begin navigation|start guidance|\bstart\b|\bbegin\b|let's go|शुरू करें|नेविगेशन शुरू करें|प्रारंभ)/i.test(
      text
    )
  ) {
    return { intent: VOICE_INTENTS.START_NAVIGATION, rawText: transcript };
  }

  if (
    /(pause navigation|pause guidance|\bpause\b|hold on|रुको|रुकें|विराम)/i.test(
      text
    )
  ) {
    return { intent: VOICE_INTENTS.PAUSE_NAVIGATION, rawText: transcript };
  }

  if (
    /(resume navigation|resume guidance|\bresume\b|\bcontinue\b|जारी रखें|आगे बढ़ो)/i.test(
      text
    )
  ) {
    return { intent: VOICE_INTENTS.RESUME_NAVIGATION, rawText: transcript };
  }

  if (
    /(repeat instruction|repeat direction|repeat step|\brepeat\b|what next|say again|what is next|दोहराएं|फिर से बताएं|क्या करना है)/i.test(
      text
    )
  ) {
    return { intent: VOICE_INTENTS.REPEAT_INSTRUCTION, rawText: transcript };
  }

  if (
    /(stop navigation|cancel navigation|end navigation|exit navigation|\bstop\b|\bquit\b|नेविगेशन रोकें|समाप्त करें|बंद करें)/i.test(
      text
    )
  ) {
    return { intent: VOICE_INTENTS.STOP_NAVIGATION, rawText: transcript };
  }

  // 3. Status Inquiries
  if (
    /(status|where am i|current location|how much left|distance left|where are we|स्थिति बताएं|मैं कहाँ हूँ|दूरी कितनी है)/i.test(
      text
    )
  ) {
    return { intent: VOICE_INTENTS.STATUS_REQUEST, rawText: transcript };
  }

  if (
    /(next checkpoint|next scan|what checkpoint|check point|अगला चेकपॉइंट|अगला पड़ाव)/i.test(
      text
    )
  ) {
    return { intent: VOICE_INTENTS.NEXT_CHECKPOINT, rawText: transcript };
  }

  if (
    /(help|what can i say|commands|options|how to use|सहायता|मदद|क्या कहूँ)/i.test(
      text
    )
  ) {
    return { intent: VOICE_INTENTS.HELP, rawText: transcript };
  }

  // 4. Destination Selection Intent
  // e.g. "take me to room 103", "navigate to cafeteria", "go to room 101", "room 103"
  const matchedLoc = matchLocationFromVoice(text, locations);
  if (matchedLoc) {
    return {
      intent: VOICE_INTENTS.SELECT_DESTINATION,
      location: matchedLoc,
      rawText: transcript,
    };
  }

  return { intent: VOICE_INTENTS.UNKNOWN, rawText: transcript };
}

/**
 * Builds user-friendly spoken audio responses for the voice assistant.
 *
 * @param {string} intent - Detected voice intent
 * @param {Object} data - Context data (location, route, step, etc.)
 * @param {string} [lang='en'] - 'en' or 'hi'
 * @returns {string} Natural spoken audio response
 */
export function buildVoiceAssistantResponse(intent, data = {}, lang = 'en') {
  const isHi = lang === 'hi';

  switch (intent) {
    case VOICE_INTENTS.SELECT_MODE_CAMERA:
      return isHi
        ? 'कैमरा विज़न चुना गया। आपको कहाँ जाना है?'
        : 'Camera vision selected. Where would you like to go?';

    case VOICE_INTENTS.SELECT_MODE_VOICE:
      return isHi
        ? 'सिर्फ वॉइस मोड चुना गया। ध्यान दें कि कैमरा आधारित बाधा चेतावनी उपलब्ध नहीं होगी। आपको कहाँ जाना है?'
        : 'Voice-only mode selected. Note that camera-based obstacle warnings will not be available. Where would you like to go?';

    case VOICE_INTENTS.SELECT_DESTINATION: {
      const locName = data.location?.label || data.location?.name || 'selected location';
      return isHi
        ? `आपका गंतव्य ${locName} है। क्या मैं मार्ग की गणना करूँ? हाँ या ना कहें।`
        : `Your destination is ${locName}. Shall I calculate the route? Say yes to confirm or no to cancel.`;
    }

    case VOICE_INTENTS.CONFIRM_CALCULATION: {
      const dist = data.distance ? `${data.distance} meters` : 'calculated';
      return isHi
        ? `मार्ग तैयार है। दूरी लगभग ${dist} है। नेविगेशन शुरू करने के लिए "शुरू करें" कहें।`
        : `Route calculated. Distance is ${dist}. Say "start navigation" to begin guidance.`;
    }

    case VOICE_INTENTS.CANCEL_ACTION:
      return isHi
        ? 'कार्रवाई रद्द कर दी गई। आप कोई अन्य गंतव्य बता सकते हैं।'
        : 'Action cancelled. You can state another destination at any time.';

    case VOICE_INTENTS.START_NAVIGATION:
      return isHi
        ? 'नेविगेशन प्रारंभ हो रहा है। कृपया निर्देशों का पालन करें।'
        : 'Starting navigation. Please follow the spoken turn-by-turn guidance.';

    case VOICE_INTENTS.PAUSE_NAVIGATION:
      return isHi
        ? 'नेविगेशन रोक दिया गया है। जारी रखने के लिए "जारी रखें" कहें।'
        : 'Navigation paused. Say "resume navigation" when you are ready to continue.';

    case VOICE_INTENTS.RESUME_NAVIGATION:
      return isHi
        ? 'नेविगेशन फिर से शुरू किया गया।'
        : 'Resuming navigation guidance.';

    case VOICE_INTENTS.STOP_NAVIGATION:
      return isHi
        ? 'नेविगेशन समाप्त कर दिया गया। नया मार्ग खोजने के लिए गंतव्य बताएं।'
        : 'Navigation stopped. State a new destination to begin a new journey.';

    case VOICE_INTENTS.STATUS_REQUEST: {
      const curr = data.currentLocationName || 'Current location';
      const dest = data.destinationName || 'Destination';
      const step = data.stepText || 'Follow path';
      return isHi
        ? `वर्तमान स्थिति: ${curr} से ${dest} की ओर। अगला कदम: ${step}`
        : `Current journey: from ${curr} toward ${dest}. Next step: ${step}`;
    }

    case VOICE_INTENTS.NEXT_CHECKPOINT: {
      const cp = data.nextCheckpointName || 'Next checkpoint on your path';
      return isHi
        ? `अगला सत्यापन चेकपॉइंट ${cp} है। वहाँ पहुँचने पर क्यूआर स्कैन करें।`
        : `Your next verification checkpoint is ${cp}. Scan the QR code upon reaching it.`;
    }

    case VOICE_INTENTS.REPEAT_INSTRUCTION:
      return (
        data.instruction ||
        (isHi ? 'कोई सक्रिय निर्देश नहीं मिला।' : 'No active instruction to repeat.')
      );

    case VOICE_INTENTS.HELP:
      return isHi
        ? 'आप कह सकते हैं: "कमरा 103 ले चलो", "शुरू करें", "रुकें", "जारी रखें", "स्थिति बताएं", या "दोहराएं"।'
        : 'You can say: "Take me to Room 103", "Start navigation", "Pause", "Resume", "Status", or "Repeat instruction".';

    case VOICE_INTENTS.UNKNOWN:
    default:
      return isHi
        ? 'क्षमा करें, मुझे यह समझ नहीं आया। आप "कमरा 103 ले चलो" या "सहायता" कह सकते हैं।'
        : 'Sorry, I did not catch that command. You can say "Take me to Room 103" or say "Help".';
  }
}
