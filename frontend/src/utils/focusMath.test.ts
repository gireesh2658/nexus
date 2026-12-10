import { evaluateFaceLandmarks, computeEngagementScore, type Point3D } from './focusMath';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function makeBaseLandmarks(): Point3D[] {
  const pts: Point3D[] = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  // Outer left/right eye corners
  pts[33] = { x: 0.40, y: 0.42 };
  pts[133] = { x: 0.45, y: 0.42 };
  pts[362] = { x: 0.55, y: 0.42 };
  pts[263] = { x: 0.60, y: 0.42 };
  // Eye lids (EAR open ~0.22 on 16:9 -> dy = 0.22 * 0.05 * 1.778 ~ 0.0195)
  pts[159] = { x: 0.425, y: 0.41 };
  pts[145] = { x: 0.425, y: 0.43 };
  // Nose & chin (noseRel = (0.50 - 0.42) / (0.63 - 0.42) = 0.381)
  pts[1] = { x: 0.50, y: 0.50 };
  pts[152] = { x: 0.50, y: 0.63 };
  // Centered irises
  pts[468] = { x: 0.425, y: 0.42 };
  pts[473] = { x: 0.575, y: 0.42 };
  return pts;
}

export function runFocusMathTests() {
  console.log('=== RUNNING FOCUS MATH & ENGAGEMENT TESTS ===');
  let passed = 0;

  // 1. Centered attentive gaze on 16:9
  const centered = evaluateFaceLandmarks(makeBaseLandmarks(), 16 / 9, false);
  assert(centered.rawScore >= 95, `Expected centered rawScore >= 95, got ${centered.rawScore}`);
  assert(centered.irisScore === 100, `Expected centered irisScore 100, got ${centered.irisScore}`);
  console.log(`  ✓ Centered gaze on 16:9 -> rawScore=${centered.rawScore.toFixed(1)}, yaw=${centered.yawDeg.toFixed(1)}°, pitch=${centered.pitchDeg.toFixed(1)}°`);
  passed++;

  // 2. Aspect ratio correction prevents roll overstatement on 16:9
  const tiltedPts = makeBaseLandmarks();
  // Vertical delta 0.04 over horizontal normalized span 0.20 -> true physical slope on 16:9 is atan2(0.04, 0.20*1.778) = 6.4° (uncorrected would be 11.3°)
  tiltedPts[33].y = 0.40;
  tiltedPts[263].y = 0.44;
  const tilted = evaluateFaceLandmarks(tiltedPts, 16 / 9, false);
  assert(tilted.rollDeg < 8, `Expected aspect-corrected roll < 8°, got ${tilted.rollDeg.toFixed(2)}°`);
  console.log(`  ✓ 16:9 aspect-corrected roll = ${tilted.rollDeg.toFixed(2)}° (uncorrected would be ~11.3°)`);
  passed++;

  // 3. Looking down slightly at notes (pitch down ~18° + lowered eyelids EAR ~0.11) keeps healthy focus
  const notesPts = makeBaseLandmarks();
  notesPts[1].y = 0.538; // noseRel ~0.56 -> pitchDeg ~ +18°
  notesPts[159].y = 0.415;
  notesPts[145].y = 0.425; // dy = 0.010 -> EAR ~ 0.112 (>= 0.09 downward threshold)
  const notes = evaluateFaceLandmarks(notesPts, 16 / 9, false);
  assert(notes.rawScore >= 85, `Expected note-taking rawScore >= 85, got ${notes.rawScore}`);
  console.log(`  ✓ Downward note-taking glance (pitch=${notes.pitchDeg.toFixed(1)}°) -> rawScore=${notes.rawScore.toFixed(1)} (no false Focus Lost)`);
  passed++;

  // 4. Strong peripheral iris shift drops irisScore
  const lateralGazePts = makeBaseLandmarks();
  lateralGazePts[468].x = 0.448; // near right corner of left eye
  lateralGazePts[473].x = 0.598; // near right corner of right eye
  const lateral = evaluateFaceLandmarks(lateralGazePts, 16 / 9, false);
  assert(lateral.irisScore < 60, `Expected peripheral iris gaze < 60, got ${lateral.irisScore}`);
  console.log(`  ✓ Peripheral iris deviation detected -> irisScore=${lateral.irisScore.toFixed(1)}`);
  passed++;

  // 5. Speech suppression prevents Focus Lost while speaking
  const awayWhileSpeakingPts = makeBaseLandmarks();
  awayWhileSpeakingPts[1].x = 0.36; // extreme head turn (~63° yaw -> poseScore ~12.5)
  const silentTurn = evaluateFaceLandmarks(awayWhileSpeakingPts, 16 / 9, false);
  const speakingTurn = evaluateFaceLandmarks(awayWhileSpeakingPts, 16 / 9, true);
  assert(silentTurn.rawScore < 50, `Expected silent head turn < 50, got ${silentTurn.rawScore}`);
  assert(speakingTurn.rawScore >= 65, `Expected speaking suppression floor >= 65, got ${speakingTurn.rawScore}`);
  console.log(`  ✓ Speech suppression floor active: silent=${silentTurn.rawScore.toFixed(1)} vs speaking=${speakingTurn.rawScore.toFixed(1)}`);
  passed++;

  // 6. Non-penalizing engagement score for attentive silent listener
  const silentListenerScore = computeEngagementScore({
    focusScore: 92,
    hasCamera: true,
    isSpeaking: false,
    speakingRatio: 0,
  });
  assert(silentListenerScore >= 85, `Expected attentive silent listener >= 85, got ${silentListenerScore}`);
  console.log(`  ✓ Silent attentive listener engagement score = ${silentListenerScore}/100 (non-penalized)`);
  passed++;

  console.log(`Focus math test suite: ${passed}/${passed} passed.`);
}

runFocusMathTests();
