/**
 * Pure aspect-ratio-corrected Focus, Iris Gaze & Engagement math helpers.
 * Free of browser DOM/React dependencies so it runs directly in Node/tsx tests.
 */

export interface Point3D {
  x: number;
  y: number;
  z?: number;
}

export interface FrameFocusMetrics {
  rawScore: number;
  poseScore: number;
  eyeScore: number;
  irisScore: number;
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
  ear: number;
}

/**
 * Computes aspect-ratio corrected head pose (yaw, pitch, roll), EAR, and iris gaze score.
 * Uses iris landmarks 468 (left iris) & 473 (right iris) when refined landmarks are present.
 */
export function evaluateFaceLandmarks(
  landmarks: Point3D[],
  aspectRatio: number = 16 / 9,
  isSpeaking: boolean = false
): FrameFocusMetrics {
  const safeAspect = aspectRatio > 0.2 ? aspectRatio : 16 / 9;
  const nose = landmarks[1];
  const leftEye = landmarks[33];
  const rightEye = landmarks[263];
  const chin = landmarks[152];

  // Aspect-corrected vector between outer eye corners
  const dx = (rightEye.x - leftEye.x) * safeAspect;
  const dyEye = rightEye.y - leftEye.y;
  const rollDeg = (dx || dyEye) ? Math.atan2(dyEye, dx) * (180 / Math.PI) : 0;

  // Aspect-corrected horizontal yaw (approximate degrees from inter-ocular midpoint)
  const rawDx = rightEye.x - leftEye.x;
  const nx = nose.x - leftEye.x;
  const yawDeg = rawDx ? ((nx / rawDx) - 0.5) * 90 : 0;

  // Vertical pitch offset (neutral face has nose ~0.38 of eyeMid-to-chin distance)
  const eyeMidY = (leftEye.y + rightEye.y) / 2;
  const faceHeight = chin.y - eyeMidY;
  const noseRel = faceHeight > 0.01 ? (nose.y - eyeMidY) / faceHeight : 0.38;
  // Center at 0.38: positive = looking down (reading notes), negative = looking up
  const pitchDeg = (noseRel - 0.38) * 100;

  // Bounds: Yaw ±28°, Pitch up -22° / Pitch down +32° (tolerates looking down at notes), Roll ±20°
  let poseScore = 100;
  if (Math.abs(yawDeg) > 28) {
    poseScore -= (Math.abs(yawDeg) - 28) * 2.5;
  }
  if (pitchDeg > 32) {
    poseScore -= (pitchDeg - 32) * 2.5;
  } else if (pitchDeg < -22) {
    poseScore -= (Math.abs(pitchDeg) - 22) * 3.0;
  }
  if (Math.abs(rollDeg) > 20) {
    poseScore -= (Math.abs(rollDeg) - 20) * 2.5;
  }
  poseScore = Math.max(0, Math.min(100, poseScore));

  // Aspect-corrected Eye Aspect Ratio (EAR) for left eye (159, 145 vertical; 33, 133 horizontal)
  const L_v1 = landmarks[159];
  const L_v2 = landmarks[145];
  const L_h1 = landmarks[33];
  const L_h2 = landmarks[133];
  const earDx = Math.abs(L_h1.x - L_h2.x) * safeAspect;
  const earDy = Math.abs(L_v1.y - L_v2.y);
  const ear = earDx > 0.001 ? earDy / earDx : 0.25;

  // Lower threshold when looking down slightly (note-taking lowers upper lid naturally)
  const earClosedThreshold = pitchDeg > 10 ? 0.09 : 0.14;
  const eyeScore = ear < earClosedThreshold ? 55 : 100;

  // Iris Gaze (MediaPipe refined iris landmarks: 468 = left iris center, 473 = right iris center)
  let irisScore = 100;
  const leftIris = landmarks[468];
  const rightIris = landmarks[473];
  const R_h1 = landmarks[362];
  const R_h2 = landmarks[263];

  if (leftIris && L_h1 && L_h2 && Math.abs(L_h2.x - L_h1.x) > 0.002) {
    const minLx = Math.min(L_h1.x, L_h2.x);
    const spanLx = Math.abs(L_h2.x - L_h1.x);
    const leftRatio = (leftIris.x - minLx) / spanLx;

    let avgOffset = Math.abs(leftRatio - 0.5);
    if (rightIris && R_h1 && R_h2 && Math.abs(R_h2.x - R_h1.x) > 0.002) {
      const minRx = Math.min(R_h1.x, R_h2.x);
      const spanRx = Math.abs(R_h2.x - R_h1.x);
      const rightRatio = (rightIris.x - minRx) / spanRx;
      avgOffset = (avgOffset + Math.abs(rightRatio - 0.5)) / 2;
    }

    // Center gaze has avgOffset <= 0.22; strong peripheral glance (> 0.24) penalizes
    if (avgOffset > 0.24) {
      irisScore = Math.max(20, 100 - (avgOffset - 0.24) * 320);
    }
  }

  // Composite Score: 55% Pose, 25% Iris Gaze, 20% Eye Openness
  let rawScore = (poseScore * 0.55) + (irisScore * 0.25) + (eyeScore * 0.20);

  // If head is sharply turned away (poseScore < 25), don't let open eyes mask off-screen turn
  if (poseScore < 25) {
    rawScore = Math.min(rawScore, poseScore + 15);
  }

  // Speech Suppression: active speaker looking at notes shouldn't false-trigger "Focus Lost"
  if (isSpeaking) {
    rawScore = Math.max(rawScore, 65);
  }

  rawScore = Math.max(0, Math.min(100, rawScore));

  return {
    rawScore,
    poseScore,
    eyeScore,
    irisScore,
    yawDeg,
    pitchDeg,
    rollDeg,
    ear,
  };
}

/**
 * Balanced Engagement Score (non-penalizing for attentive silent listeners).
 * Weights: 60% Focus Score + 25% Presence (camera or speaking) + 15% Participation/Attentiveness.
 */
export function computeEngagementScore(params: {
  focusScore: number;
  hasCamera: boolean;
  isSpeaking: boolean;
  speakingRatio: number;
}): number {
  const { focusScore, hasCamera, isSpeaking, speakingRatio } = params;
  const presenceScore = (hasCamera || isSpeaking) ? 100 : 40;
  // Base 75 for attentive listening when focus >= 65; scales to 100 with active participation
  const attentiveBase = focusScore >= 65 ? 75 : Math.max(20, focusScore);
  const participationScore = Math.max(
    attentiveBase,
    Math.min(100, 75 + (speakingRatio / 0.25) * 25)
  );

  const composite =
    (focusScore * 0.60) +
    (presenceScore * 0.25) +
    (participationScore * 0.15);

  return Math.round(Math.max(0, Math.min(100, composite)));
}
