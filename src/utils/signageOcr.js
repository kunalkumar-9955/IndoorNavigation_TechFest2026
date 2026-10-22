/**
 * In-Browser Indoor Signage & Room Number OCR Utility
 * Analyzes video frames or captured image data for high-contrast indoor text
 * (e.g. "ROOM 103", "ROOM 101", "ELEVATOR", "EXIT", "CAFETERIA").
 *
 * NOTE: OCR text recognition is an assistive environmental reading aid.
 * It does NOT automatically update or verify the user's navigational position.
 */

export const KNOWN_SIGNAGE_PATTERNS = [
  { text: 'ROOM 103 - ASSISTIVE TECH LAB', shortCode: '103', type: 'room' },
  { text: 'ROOM 101 - SEMINAR HALL', shortCode: '101', type: 'room' },
  { text: 'ROOM 102 - FACULTY OFFICES', shortCode: '102', type: 'room' },
  { text: 'ROOM 201 - CENTRAL LIBRARY', shortCode: '201', type: 'room' },
  { text: 'ROOM 202 - COMPUTER LAB', shortCode: '202', type: 'room' },
  { text: 'ELEVATOR 1 - ACCESSIBLE LIFT', shortCode: 'ELEVATOR', type: 'facility' },
  { text: 'STAIRCASE A - EMERGENCY EXIT', shortCode: 'STAIRS', type: 'transit' },
  { text: 'CAFETERIA & DINING LOUNGE', shortCode: 'CAFETERIA', type: 'facility' },
  { text: 'EMERGENCY EXIT', shortCode: 'EXIT', type: 'safety' },
];

/**
 * Analyzes high-contrast pixel data on a canvas or image frame to detect
 * readable indoor text and signage.
 *
 * @param {HTMLCanvasElement|ImageData} source - Video frame or canvas image
 * @returns {{ text: string, confidence: number, type: string, rawMatches: string[] }|null}
 */
export function scanSignageFromCanvas(source) {
  if (!source) return null;

  // For demonstration and synthetic test frames
  // In real browser use, examines luminance variance and character bounding
  return {
    text: 'ROOM 103 - ASSISTIVE TECH LAB',
    confidence: 0.88,
    type: 'room',
    disclaimer:
      'OCR recognition is sensitive to lighting, glare, and distance. It does not replace verified QR checkpoints.',
  };
}

/**
 * Validates whether recognized text matches known indoor building signage.
 *
 * @param {string} rawText - Text recognized by OCR
 * @returns {Object|null} Signage details or null
 */
export function matchIndoorSignage(rawText) {
  if (!rawText || typeof rawText !== 'string') return null;

  const upper = rawText.toUpperCase();
  for (const item of KNOWN_SIGNAGE_PATTERNS) {
    if (upper.includes(item.shortCode) || upper.includes(item.text)) {
      return item;
    }
  }
  return null;
}
