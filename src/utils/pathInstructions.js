/**
 * Turn-by-Turn Navigation Instructions Generator
 * Converts calculated graph routes into sensory-rich, accessible step-by-step
 * spoken and readable instructions.
 */

import { getLocationById } from './mapValidator';

// Configurable comfortable walking speed for visually impaired indoor transit (meters/second)
export const DEFAULT_WALKING_SPEED_MPS = 0.85;

/**
 * Determines relative turn angle between three consecutive points (A -> B -> C).
 * Returns 'left', 'right', 'straight', or 'slight' based on 2D vector cross product.
 */
function calculateTurnDirection(locA, locB, locC) {
  if (!locA || !locB || !locC) return null;
  if (locA.floorId !== locB.floorId || locB.floorId !== locC.floorId) return null;
  if (
    typeof locA.x !== 'number' ||
    typeof locB.x !== 'number' ||
    typeof locC.x !== 'number'
  ) {
    return null;
  }

  // Vector 1: A -> B
  const v1x = locB.x - locA.x;
  const v1y = locB.y - locA.y;

  // Vector 2: B -> C
  const v2x = locC.x - locB.x;
  const v2y = locC.y - locB.y;

  // 2D cross product: v1x * v2y - v1y * v2x
  // In screen coordinates (y down), positive cross product is turn right, negative is turn left
  const cross = v1x * v2y - v1y * v2x;
  const dot = v1x * v2x + v1y * v2y;
  const mag1 = Math.sqrt(v1x * v1x + v1y * v1y);
  const mag2 = Math.sqrt(v2x * v2x + v2y * v2y);

  if (mag1 === 0 || mag2 === 0) return null;

  const cosTheta = dot / (mag1 * mag2);
  const angleRad = Math.acos(Math.max(-1, Math.min(1, cosTheta)));
  const angleDeg = (angleRad * 180) / Math.PI;

  // If angle is less than ~25 degrees, consider it continuing straight
  if (angleDeg < 25) return 'straight';

  // Cross product sign
  if (cross > 0) {
    return angleDeg > 65 ? 'turn right' : 'bear slight right';
  } else {
    return angleDeg > 65 ? 'turn left' : 'bear slight left';
  }
}

/**
 * Generates an ordered sequence of accessible turn-by-turn guidance steps.
 * 
 * @param {Object} mapData - Indoor map data
 * @param {Object} routeResult - Result from Dijkstra or A*
 * @param {Object} [options] - Options: { walkingSpeed?: number }
 * @returns {Object} Instructions object with steps array, totalDistance, and estimatedSeconds
 */
export function generateRouteInstructions(mapData, routeResult, options = {}) {
  const { walkingSpeed = DEFAULT_WALKING_SPEED_MPS } = options;

  if (!routeResult || !routeResult.success || !Array.isArray(routeResult.nodes)) {
    return {
      success: false,
      steps: [],
      totalDistance: 0,
      estimatedSeconds: 0,
      error: routeResult?.error || 'No valid route available to generate instructions.',
    };
  }

  const { nodes, edges, totalDistance } = routeResult;

  if (nodes.length <= 1) {
    const singleLoc = getLocationById(mapData, nodes[0]);
    return {
      success: true,
      totalDistance: 0,
      estimatedSeconds: 0,
      steps: [
        {
          stepIndex: 1,
          locationId: nodes[0],
          locationLabel: singleLoc?.label || nodes[0],
          floorId: singleLoc?.floorId || 'FLOOR_1',
          instructionText: `You are already at your destination: ${singleLoc?.label || nodes[0]}.`,
          distanceMeters: 0,
          landmarkCue: singleLoc?.landmarkInfo || '',
          isArrival: true,
        },
      ],
    };
  }

  const steps = [];

  for (let i = 0; i < nodes.length - 1; i++) {
    const currId = nodes[i];
    const nextId = nodes[i + 1];
    const prevId = i > 0 ? nodes[i - 1] : null;

    const currLoc = getLocationById(mapData, currId);
    const nextLoc = getLocationById(mapData, nextId);
    const prevLoc = prevId ? getLocationById(mapData, prevId) : null;
    const edge = edges[i];

    const dist = edge ? Math.round(edge.distance * 10) / 10 : 0;
    const isFloorChange = currLoc && nextLoc && currLoc.floorId !== nextLoc.floorId;

    let actionText = '';

    const turnDir = calculateTurnDirection(prevLoc, currLoc, nextLoc);
    if (isFloorChange) {
      if (currLoc.type === 'lift' || nextLoc.type === 'lift') {
        actionText = `Take Elevator 1 from ${currLoc.floorId} to ${nextLoc.floorId}. Exit at ${nextLoc.label}.`;
      } else if (currLoc.type === 'stairs' || nextLoc.type === 'stairs') {
        actionText = `Caution: Take Staircase A from ${currLoc.floorId} to ${nextLoc.floorId}. Watch for tactile warning strip.`;
      } else {
        actionText = `Transit between floors from ${currLoc.floorId} to ${nextLoc.floorId}.`;
      }
    } else if (i === 0) {
      // First Step
      actionText = `Start from ${currLoc.label}. Proceed ${dist} meters along hallway to ${nextLoc.label}.`;
    } else {
      // Middle Steps: calculate turn direction if geometry permits
      if (turnDir && turnDir !== 'straight') {
        actionText = `At ${currLoc.label}, ${turnDir}. Proceed ${dist} meters to ${nextLoc.label}.`;
      } else {
        actionText = `Continue straight through ${currLoc.label} for ${dist} meters toward ${nextLoc.label}.`;
      }
    }

    steps.push({
      stepIndex: i + 1,
      fromLocationId: currId,
      toLocationId: nextId,
      locationLabel: currLoc?.label || currId,
      nextLocationLabel: nextLoc?.label || nextId,
      floorId: currLoc?.floorId || 'FLOOR_1',
      nextFloorId: nextLoc?.floorId || 'FLOOR_1',
      instructionText: actionText,
      turnDirection: turnDir || (i === 0 ? 'straight' : 'straight'),
      distanceMeters: dist,
      landmarkCue: currLoc?.landmarkInfo || '',
      isFloorChange,
      isArrival: false,
    });
  }

  // Final Step: Destination Arrival
  const finalId = nodes[nodes.length - 1];
  const finalLoc = getLocationById(mapData, finalId);

  steps.push({
    stepIndex: steps.length + 1,
    locationId: finalId,
    locationLabel: finalLoc?.label || finalId,
    floorId: finalLoc?.floorId || 'FLOOR_1',
    instructionText: `You have arrived at your destination: ${finalLoc?.label || finalId}.`,
    distanceMeters: 0,
    landmarkCue: finalLoc?.landmarkInfo || '',
    isArrival: true,
  });

  const estimatedSeconds = Math.round(totalDistance / walkingSpeed);

  return {
    success: true,
    steps,
    totalDistance,
    estimatedSeconds,
    walkingSpeedMps: walkingSpeed,
  };
}

/**
 * Validates spoken turn commands ("Turn left", "Turn right") against active navigation state
 * and verified junction position.
 *
 * @param {'left'|'right'} direction - Requested turn direction
 * @param {Object} context - { navigationState, currentStep, currentCheckpointLocation, language }
 * @returns {{ isValid: boolean, message: string }}
 */
export function validateTurnCommand(direction, context = {}) {
  const {
    navigationState,
    currentStep,
    currentCheckpointLocation,
    language = 'en',
  } = context;

  // 1. Navigation state check
  if (navigationState !== 'NAVIGATING') {
    return {
      isValid: false,
      message:
        language === 'hi'
          ? 'नेविगेशन अभी सक्रिय नहीं है। पहले नेविगेशन शुरू करें।'
          : 'Turn commands are only valid while navigation is active. Say start navigation to begin your route.',
    };
  }

  // 2. Checkpoint / Localization check
  if (!currentCheckpointLocation) {
    return {
      isValid: false,
      message:
        language === 'hi'
          ? 'आपकी वर्तमान स्थिति अभी सत्यापित नहीं है। कृपया मुड़ने से पहले निकटतम चेकपॉइंट स्कैन करें।'
          : 'Your current position is not verified at a known junction. Please scan a QR checkpoint before turning.',
    };
  }

  // 3. Step validation
  if (!currentStep) {
    return {
      isValid: false,
      message:
        language === 'hi'
          ? 'कोई सक्रिय मार्ग निर्देश नहीं मिला।'
          : 'No active route instruction is available for this location.',
    };
  }

  const stepText = (currentStep.instructionText || currentStep.instruction || '').toLowerCase();
  const stepTurn = (currentStep.turnDirection || '').toLowerCase();
  const isRightRequest = direction === 'right';
  const isLeftRequest = direction === 'left';

  const routeInstructsRight =
    stepTurn.includes('right') ||
    stepText.includes('turn right') ||
    stepText.includes('bear slight right');
  const routeInstructsLeft =
    stepTurn.includes('left') ||
    stepText.includes('turn left') ||
    stepText.includes('bear slight left');
  const routeContinuesStraight =
    stepTurn === 'straight' || stepText.includes('straight') || stepText.includes('proceed');

  if (isRightRequest) {
    if (routeInstructsRight) {
      return {
        isValid: true,
        message:
          language === 'hi'
            ? `सही मोड़। ${currentStep.locationLabel || 'यहाँ'} पर दाएं मुड़ें और आगे बढ़ें।`
            : `Right turn confirmed. At ${currentStep.locationLabel || 'this junction'}, turn right and proceed ${currentStep.distanceMeters || ''} meters to ${currentStep.nextLocationLabel || 'your next waypoint'}.`,
      };
    } else if (routeInstructsLeft) {
      return {
        isValid: false,
        message:
          language === 'hi'
            ? `सावधानी: दायां मोड़ आपके मार्ग के विपरीत है। आपको बाएं मुड़ना है।`
            : `Caution: Turning right conflicts with your mapped route. Your route requires turning left toward ${currentStep.nextLocationLabel || 'the next area'}. Do not turn right without recalculating.`,
      };
    } else if (routeContinuesStraight) {
      return {
        isValid: false,
        message:
          language === 'hi'
            ? `सावधानी: यहाँ गलियारे में सीधा चलना है। कोई दायां मोड़ नहीं है।`
            : `Caution: Your route continues straight ahead along the hallway toward ${currentStep.nextLocationLabel || 'ahead'}. Turning right leads off the mapped route.`,
      };
    } else {
      return {
        isValid: false,
        message:
          language === 'hi'
            ? `यहाँ कोई दायां मोड़ उपलब्ध नहीं है। कृपया मार्ग निर्देशों का पालन करें।`
            : `No verified right turn exists at ${currentStep.locationLabel || 'this point'}. Please continue following the spoken route.`,
      };
    }
  }

  if (isLeftRequest) {
    if (routeInstructsLeft) {
      return {
        isValid: true,
        message:
          language === 'hi'
            ? `सही मोड़। ${currentStep.locationLabel || 'यहाँ'} पर बाएं मुड़ें और आगे बढ़ें।`
            : `Left turn confirmed. At ${currentStep.locationLabel || 'this junction'}, turn left and proceed ${currentStep.distanceMeters || ''} meters to ${currentStep.nextLocationLabel || 'your next waypoint'}.`,
      };
    } else if (routeInstructsRight) {
      return {
        isValid: false,
        message:
          language === 'hi'
            ? `सावधानी: बायां मोड़ आपके मार्ग के विपरीत है। आपको दाएं मुड़ना है।`
            : `Caution: Turning left conflicts with your mapped route. Your route requires turning right toward ${currentStep.nextLocationLabel || 'the next area'}. Do not turn left without recalculating.`,
      };
    } else if (routeContinuesStraight) {
      return {
        isValid: false,
        message:
          language === 'hi'
            ? `सावधानी: यहाँ गलियारे में सीधा चलना है। कोई बायां मोड़ नहीं है।`
            : `Caution: Your route continues straight ahead along the hallway toward ${currentStep.nextLocationLabel || 'ahead'}. Turning left leads off the mapped route.`,
      };
    } else {
      return {
        isValid: false,
        message:
          language === 'hi'
            ? `यहाँ कोई बायां मोड़ उपलब्ध नहीं है। कृपया मार्ग निर्देशों का पालन करें।`
            : `No verified left turn exists at ${currentStep.locationLabel || 'this point'}. Please continue following the spoken route.`,
      };
    }
  }

  return {
    isValid: false,
    message: 'Unknown turn command.',
  };
}
