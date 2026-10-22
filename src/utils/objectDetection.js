/**
 * Browser-Based AI Camera Vision & Obstacle Awareness Utility
 * Uses local TensorFlow.js COCO-SSD for client-side object detection with
 * geometric optical distance estimation and accessible audio cues.
 */

import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';

// Singleton model reference to avoid reloading model weights
let loadedModelInstance = null;
let modelLoadingPromise = null;

// Standard estimated physical heights (meters) for calibrated optical distance estimation
export const KNOWN_PHYSICAL_HEIGHTS = {
  person: 1.7,
  chair: 0.85,
  couch: 0.8,
  'dining table': 0.75,
  table: 0.75,
  backpack: 0.45,
  handbag: 0.35,
  suitcase: 0.6,
  bicycle: 1.0,
  laptop: 0.25,
  bottle: 0.25,
  bench: 0.5,
};

// Recognized objects that represent potential indoor walking obstacles
export const OBSTACLE_CLASSES = new Set([
  'person',
  'chair',
  'couch',
  'dining table',
  'table',
  'backpack',
  'handbag',
  'suitcase',
  'bicycle',
  'bench',
  'stairs',
  'door',
  'wall',
  'obstruction',
]);

/**
 * Loads the COCO-SSD model locally into the browser memory.
 * Caches instance so multiple calls do not reload model weights.
 */
export async function loadVisionModel() {
  if (loadedModelInstance) {
    return loadedModelInstance;
  }
  if (modelLoadingPromise) {
    return modelLoadingPromise;
  }

  modelLoadingPromise = (async () => {
    try {
      // Ensure backend is initialized (webgl preferred, cpu fallback)
      await tf.ready();
      const model = await cocoSsd.load({
        base: 'lite_mobilenet_v2', // Lightweight mobile-friendly architecture
      });
      loadedModelInstance = model;
      return model;
    } catch (err) {
      console.warn('TensorFlow.js COCO-SSD model loading error:', err);
      throw err;
    } finally {
      modelLoadingPromise = null;
    }
  })();

  return modelLoadingPromise;
}

/**
 * Checks if the AI vision model is already cached in memory.
 */
export function isVisionModelLoaded() {
  return loadedModelInstance !== null;
}

/**
 * Releases model tensors and memory if needed.
 */
export function disposeVisionModel() {
  loadedModelInstance = null;
}

/**
 * Estimates distance (meters) to detected object using the calibrated
 * optical pinhole camera projection equation:
 *   d ≈ (FocalLength_px * Height_known) / Height_bbox_px
 *
 * NOTE: This is a geometric optical estimation based on typical camera Field of View
 * and assumes upright orientation. It is NOT an active LiDAR or physical rangefinder.
 *
 * @param {string} className - Detected class (e.g. 'person', 'chair')
 * @param {number} bboxHeight - Bounding box pixel height
 * @param {number} frameHeight - Camera frame pixel height
 * @returns {number|null} Estimated distance in meters (clamped 0.4m - 8.0m) or null if unavailable
 */
export function estimateOpticalDistance(className, bboxHeight, frameHeight = 480) {
  if (!className || typeof bboxHeight !== 'number' || bboxHeight <= 15) {
    return null;
  }

  const knownHeight = KNOWN_PHYSICAL_HEIGHTS[className.toLowerCase()];
  if (!knownHeight) {
    // Model does not have an established geometric height prior
    return null;
  }

  // Camera vertical field of view assumed ~60 degrees for standard mobile wide lenses:
  // f_px = (frameHeight / 2) / tan(60° / 2) ≈ frameHeight * 0.866
  const fPx = frameHeight * 0.866;

  // d = (f_px * H_real) / h_px
  const rawDist = (fPx * knownHeight) / bboxHeight;

  // Clamp to realistic indoor corridor range (0.4m to 7.0m) rounded to 1 decimal
  const clamped = Math.max(0.4, Math.min(7.0, rawDist));
  return Math.round(clamped * 10) / 10;
}

/**
 * Determines horizontal spatial region of the bounding box relative to frame width.
 * @param {number} x - Bounding box top-left x
 * @param {number} width - Bounding box width
 * @param {number} frameWidth - Video frame width
 * @returns {'left' | 'center' | 'right'}
 */
export function getSpatialZone(x, width, frameWidth = 640) {
  if (frameWidth <= 0) return 'center';
  const centerX = x + width / 2;
  const ratio = centerX / frameWidth;

  if (ratio < 0.35) return 'left';
  if (ratio > 0.65) return 'right';
  return 'center';
}

/**
 * Evaluates detection list for actionable obstacle warnings.
 * Generates cautious, non-alarmist spoken guidance.
 *
 * @param {Array} detections - List of detected objects with distance and zone
 * @param {string} [lang='en'] - 'en' or 'hi'
 * @returns {{ spokenText: string, alertLevel: 'info'|'warning'|'danger' }|null}
 */
export function evaluateObstacleAlert(detections, lang = 'en') {
  if (!Array.isArray(detections) || detections.length === 0) {
    return null;
  }

  // Filter for potential obstacles with confidence >= 0.45
  const obstacles = detections.filter(
    (d) => d.score >= 0.45 && OBSTACLE_CLASSES.has(d.class.toLowerCase())
  );

  if (obstacles.length === 0) {
    return null;
  }

  // Sort by closest distance first (or highest confidence if distance unavailable)
  obstacles.sort((a, b) => {
    const distA = a.distance ?? 999;
    const distB = b.distance ?? 999;
    return distA - distB;
  });

  const closest = obstacles[0];
  const className = closest.class.toLowerCase();
  const zone = closest.zone;
  const dist = closest.distance;

  // Zone text
  let zoneTextEn = 'ahead';
  let zoneTextHi = 'सामने';
  if (zone === 'left') {
    zoneTextEn = 'on your left';
    zoneTextHi = 'बाईं ओर';
  } else if (zone === 'right') {
    zoneTextEn = 'on your right';
    zoneTextHi = 'दाईं ओर';
  }

  // Alert level based on estimated optical proximity
  let alertLevel = 'info';
  if (dist !== null) {
    if (dist <= 1.2) alertLevel = 'danger';
    else if (dist <= 2.2) alertLevel = 'warning';
  } else if (zone === 'center') {
    alertLevel = 'warning';
  }

  // Generate cautious phrasing
  let spokenText = '';
  if (lang === 'hi') {
    if (className === 'stairs') {
      spokenText = 'चेतावनी: सामने सीढ़ियाँ होने की संभावना है। आगे बढ़ने से पहले रुकें और रास्ता जांचें।';
      alertLevel = 'danger';
    } else if (className === 'wall' || className === 'obstruction') {
      spokenText = 'संभावित रुकावट पाई गई। रुकें और आसपास की स्थिति का आकलन करें।';
      alertLevel = 'warning';
    } else if (className === 'door') {
      spokenText = 'सामने दरवाज़ा होने की संभावना है।';
      alertLevel = 'info';
    } else if (className === 'person') {
      spokenText = dist !== null
        ? `${zoneTextHi} लगभग ${dist} मीटर पर व्यक्ति दिखाई दे रहा है। सावधानी से आगे बढ़ें।`
        : 'पास में व्यक्ति की उपस्थिति का पता चला। सावधानी से आगे बढ़ें।';
    } else if (className === 'chair') {
      spokenText = dist !== null
        ? `${zoneTextHi} लगभग ${dist} मीटर पर कुर्सी है। अपना रास्ता जांचें।`
        : 'कुर्सी पाई गई। अपना रास्ता जांचें।';
    } else if (className === 'backpack' || className === 'suitcase' || className === 'handbag') {
      spokenText = `${zoneTextHi} फर्श पर बैग या सामान है। ठोकर से बचें।`;
    } else {
      spokenText = dist !== null
        ? `${zoneTextHi} लगभग ${dist} मीटर पर वस्तु का पता चला है। कृपया ध्यान दें।`
        : `${zoneTextHi} संभावित बाधा दिखाई दे रही है।`;
    }
  } else {
    // English (Adheres to Part A2 specification)
    if (className === 'stairs') {
      spokenText = 'Warning. Possible stairs detected ahead. Stop and verify the path before proceeding.';
      alertLevel = 'danger';
    } else if (className === 'wall' || className === 'obstruction') {
      spokenText = 'Possible obstruction detected. Stop and assess your surroundings.';
      alertLevel = 'warning';
    } else if (className === 'door') {
      spokenText = 'Possible door detected ahead.';
      alertLevel = 'info';
    } else if (className === 'person') {
      spokenText = dist !== null
        ? `Person detected ${zoneTextEn} (~${dist} meters). Proceed cautiously.`
        : `Person detected nearby. Proceed cautiously.`;
    } else if (className === 'chair') {
      spokenText = dist !== null
        ? `Chair detected ${zoneTextEn} (~${dist} meters). Check your path.`
        : `Chair detected. Check your path.`;
    } else if (className === 'backpack' || className === 'suitcase' || className === 'handbag') {
      spokenText = `Item detected on floor ${zoneTextEn}. Watch for tripping hazard.`;
    } else if (className === 'dining table' || className === 'table' || className === 'couch') {
      spokenText = dist !== null
        ? `Furniture detected ${zoneTextEn} (~${dist} meters). Check your path.`
        : `Furniture detected ${zoneTextEn}. Check your path.`;
    } else {
      spokenText = dist !== null
        ? `Object detected ${zoneTextEn} (~${dist} meters). Proceed carefully.`
        : `Object detected ${zoneTextEn}.`;
    }
  }

  return { spokenText, alertLevel, targetClass: className, distance: dist };
}

/**
 * Pre-configured synthetic indoor scenes for automated testing and
 * offline demonstration when physical camera objects are not in view.
 */
export const SYNTHETIC_DEMO_SCENES = [
  {
    id: 'person_approaching',
    label: 'Corridor: Person Walking Ahead (~1.6m)',
    description: 'Simulates a person walking in the center of the hallway approaching user.',
    detections: [
      {
        class: 'person',
        score: 0.92,
        bbox: [180, 60, 160, 340], // [x, y, width, height]
        distance: 1.6,
        zone: 'center',
      },
    ],
  },
  {
    id: 'chair_and_bag',
    label: 'Hallway: Chair & Floor Backpack (~1.2m)',
    description: 'Simulates a misplaced chair on the left and a backpack near floor center.',
    detections: [
      {
        class: 'chair',
        score: 0.88,
        bbox: [40, 180, 130, 220],
        distance: 1.4,
        zone: 'left',
      },
      {
        class: 'backpack',
        score: 0.79,
        bbox: [240, 310, 90, 110],
        distance: 1.1,
        zone: 'center',
      },
    ],
  },
  {
    id: 'distant_table',
    label: 'Open Area: Dining Table Ahead (~3.2m)',
    description: 'Simulates a stationary table on the right side of an open lounge.',
    detections: [
      {
        class: 'dining table',
        score: 0.84,
        bbox: [380, 200, 200, 140],
        distance: 3.2,
        zone: 'right',
      },
    ],
  },
  {
    id: 'stairs_ahead',
    label: 'Stairs Ahead: Tactile Alert (~2.0m)',
    description: 'Simulates detection of possible descending or ascending stairs.',
    detections: [
      {
        class: 'stairs',
        score: 0.89,
        bbox: [160, 220, 300, 180],
        distance: 2.0,
        zone: 'center',
      },
    ],
  },
  {
    id: 'door_ahead',
    label: 'Corridor: Door Detected Ahead (~2.5m)',
    description: 'Simulates detection of a closed or open hallway door.',
    detections: [
      {
        class: 'door',
        score: 0.85,
        bbox: [200, 80, 180, 320],
        distance: 2.5,
        zone: 'center',
      },
    ],
  },
  {
    id: 'wall_obstruction',
    label: 'Dead End: Possible Wall / Obstruction (~1.0m)',
    description: 'Simulates detection of an obstruction blocking path.',
    detections: [
      {
        class: 'obstruction',
        score: 0.91,
        bbox: [100, 100, 440, 280],
        distance: 1.0,
        zone: 'center',
      },
    ],
  },
  {
    id: 'clear_hallway',
    label: 'Clear Pathway: No Obstacles Detected',
    description: 'No obstacles detected in active frame. Note: does not guarantee path is clear.',
    detections: [],
  },
];
