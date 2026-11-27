import type { PhoneAccentPreset, ThemeMode } from './novayState';
import {
  ACTION_DIALOGUE,
  ANIME_DIALOGUE,
  EMOTION_DIALOGUE,
  SECTION_DIALOGUE_BANKS,
  TIME_GREETING_POOL,
  ZONE_EMOTION_BONUSES,
  createDialogueDeck,
  getAllUniqueNoaMessages,
} from './noaDialogue';

export type { DialogueDeck, ZoneWhisperEntry } from './noaDialogue';
export { SECTION_DIALOGUE_BANKS, createDialogueDeck, getAllUniqueNoaMessages };

export type MascotEmotion =
  | 'neutral'
  | 'happy'
  | 'excited'
  | 'starry'
  | 'love'
  | 'curious'
  | 'smug'
  | 'mischievous'
  | 'shy'
  | 'wink'
  | 'surprised'
  | 'focused'
  | 'sleepy'
  | 'dizzy';

export type ManpuType =
  | 'none'
  | 'question'
  | 'exclaim'
  | 'heart'
  | 'note'
  | 'sweat'
  | 'bulb'
  | 'dizzy';

export type MascotState =
  | 'greeting'
  | 'curious'
  | 'playful'
  | 'guiding'
  | 'pondering'
  | 'resting'
  | 'celebrating';

export type MascotZone = 'hero' | 'promise' | 'features' | 'install' | 'faq' | 'ocean';

export type WanderDirection =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'vertical-left-up'
  | 'vertical-right-up'
  | 'horizon-left-up'
  | 'horizon-right-up'
  | 'diagonal-left-down'
  | 'diagonal-right-down';

export interface WanderTarget {
  x: number;
  y: number;
  direction: WanderDirection;
  durationMs: number;
}

export interface MascotKeyframe {
  progress: number;
  zone: MascotZone;
  state: MascotState;
  emotion: MascotEmotion;
  xRatio: number;
  yRatio: number;
  sizePx: number;
  ringTiltDeg: number;
  earPerky: number;
}

export interface MascotChoreographyTarget {
  zone: MascotZone;
  state: MascotState;
  emotion: MascotEmotion;
  x: number;
  y: number;
  size: number;
  ringTiltDeg: number;
  earPerky: number;
  isMobile: boolean;
}

export interface EmotionParams {
  opennessL: number;
  opennessR: number;
  /** -1 = sleepy downward arc, 0 = capsule/round, +1 = happy upward crescent */
  arcCurve: number;
  /** >1 widens eye horizontally/vertically for surprise */
  eyeScale: number;
  cheekBlush: number;
  /** -1 = determined/focused brow slant, 0 = neutral, +1 = raised/curious */
  browTilt: number;
  sparkle: number;
  earPerky: number;
  /** -0.65 = small surprised 'o', 0 = subtle calm, +1 = cheerful Kitsune smile */
  mouthCurve: number;
  /** 0..1 subtle Kitsune forehead crest glow */
  foreheadGlow: number;
  /** 0..0.65 lowers upper eyelid for smug / shy / relaxed half-lid gaze */
  lidRaise: number;
  /** -1..+1 asymmetric eye scale/brow offset for curious / mischievous looks */
  eyeAsym: number;
  /** 0..1 4-point star anime eye catchlight / pupil */
  starEye: number;
  /** 0..1 heart anime eye highlight for love / affection */
  heartEye: number;
  /** 0..1 spinning spiral dizzy eyes */
  dizzyEye: number;
}

export interface MascotPalette {
  bodyTop: string;
  bodyBottom: string;
  rim: string;
  contour: string;
  eye: string;
  irisGlow: string;
  blush: string;
  hanko: string;
  earOuter: string;
  earInner: string;
  spark: string;
}

export interface Spring2DState {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface ScalarSpringState {
  value: number;
  velocity: number;
}

export const MASCOT_DESKTOP_KEYFRAMES: readonly MascotKeyframe[] = [
  {
    progress: 0.0,
    zone: 'hero',
    state: 'greeting',
    emotion: 'neutral',
    xRatio: 0.948,
    yRatio: 0.85,
    sizePx: 98,
    ringTiltDeg: -10,
    earPerky: 0.88,
  },
  {
    progress: 0.18,
    zone: 'promise',
    state: 'curious',
    emotion: 'focused',
    xRatio: 0.044,
    yRatio: 0.78,
    sizePx: 80,
    ringTiltDeg: 14,
    earPerky: 0.72,
  },
  {
    progress: 0.34,
    zone: 'features',
    state: 'playful',
    emotion: 'excited',
    xRatio: 0.952,
    yRatio: 0.56,
    sizePx: 86,
    ringTiltDeg: -16,
    earPerky: 0.85,
  },
  {
    progress: 0.5,
    zone: 'features',
    state: 'playful',
    emotion: 'neutral',
    xRatio: 0.044,
    yRatio: 0.62,
    sizePx: 82,
    ringTiltDeg: 12,
    earPerky: 0.9,
  },
  {
    progress: 0.66,
    zone: 'install',
    state: 'guiding',
    emotion: 'focused',
    xRatio: 0.952,
    yRatio: 0.74,
    sizePx: 78,
    ringTiltDeg: -8,
    earPerky: 0.74,
  },
  {
    progress: 0.82,
    zone: 'faq',
    state: 'pondering',
    emotion: 'neutral',
    xRatio: 0.044,
    yRatio: 0.80,
    sizePx: 76,
    ringTiltDeg: 10,
    earPerky: 0.56,
  },
  {
    progress: 1.0,
    zone: 'ocean',
    state: 'resting',
    emotion: 'sleepy',
    xRatio: 0.94,
    yRatio: 0.85,
    sizePx: 90,
    ringTiltDeg: 4,
    earPerky: 0.2,
  },
];

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep01(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/**
 * Computes safe target coordinates, size, state, and emotion from scroll progress (0..1)
 * and viewport dimensions so the mascot glides across outer gutters without overlapping copy.
 */
export function computeScrollChoreography(
  scrollProgress: number,
  viewportWidth: number,
  viewportHeight: number
): MascotChoreographyTarget {
  const p = clamp01(scrollProgress);
  const vw = Math.max(320, viewportWidth || 1440);
  const vh = Math.max(480, viewportHeight || 900);
  const isMobile = vw < 900;

  // Locate surrounding keyframes
  let prev = MASCOT_DESKTOP_KEYFRAMES[0];
  let next = MASCOT_DESKTOP_KEYFRAMES[MASCOT_DESKTOP_KEYFRAMES.length - 1];

  for (let i = 0; i < MASCOT_DESKTOP_KEYFRAMES.length - 1; i++) {
    const a = MASCOT_DESKTOP_KEYFRAMES[i];
    const b = MASCOT_DESKTOP_KEYFRAMES[i + 1];
    if (p >= a.progress && p <= b.progress) {
      prev = a;
      next = b;
      break;
    }
  }

  const span = Math.max(0.0001, next.progress - prev.progress);
  const localT = smoothstep01((p - prev.progress) / span);
  const active = localT < 0.5 ? prev : next;

  if (isMobile) {
    // Compact screens: stay cleanly tucked in lower-right corner above safe margin
    const mobileSize = Math.round(lerp(54, 46, Math.sin(p * Math.PI) * 0.85));
    const pad = mobileSize * 0.5 + 14;
    const x = vw - pad;
    const y = Math.max(
      pad + 72,
      Math.min(vh - pad - 6, lerp(vh - pad - 8, vh - pad - 24, Math.sin(p * Math.PI)))
    );

    return {
      zone: active.zone,
      state: active.state,
      emotion: active.emotion,
      x,
      y,
      size: mobileSize,
      ringTiltDeg: lerp(prev.ringTiltDeg, next.ringTiltDeg, localT),
      earPerky: lerp(prev.earPerky, next.earPerky, localT),
      isMobile: true,
    };
  }

  // On narrower desktops (< 1320px) without wide side gutters, stay along bottom corners
  const hasWideGutters = vw >= 1320;
  const rawSize = lerp(prev.sizePx, next.sizePx, localT);
  const size = Math.round(hasWideGutters ? rawSize : rawSize * 0.82);
  const half = size * 0.5;
  const safeMarginX = half + 18;
  const safeMarginTop = half + 92;
  const safeMarginBottom = half + 20;

  let rawX = lerp(prev.xRatio, next.xRatio, localT) * vw;
  let rawY = lerp(prev.yRatio, next.yRatio, localT) * vh;

  if (hasWideGutters) {
    // Arc slightly downward when crossing horizontally between left & right gutters
    const crossDist = Math.abs(next.xRatio - prev.xRatio);
    if (crossDist > 0.5) {
      const arcDip = Math.sin(localT * Math.PI) * (vh * 0.14);
      rawY = Math.min(vh - safeMarginBottom, rawY + arcDip);
    }
  } else {
    rawX = lerp(prev.xRatio, next.xRatio, localT) > 0.5 ? vw - safeMarginX : safeMarginX;
    rawY = vh - safeMarginBottom - 6;
  }

  const x = Math.min(vw - safeMarginX, Math.max(safeMarginX, rawX));
  const y = Math.min(vh - safeMarginBottom, Math.max(safeMarginTop, rawY));

  return {
    zone: active.zone,
    state: active.state,
    emotion: active.emotion,
    x,
    y,
    size,
    ringTiltDeg: lerp(prev.ringTiltDeg, next.ringTiltDeg, localT),
    earPerky: lerp(prev.earPerky, next.earPerky, localT),
    isMobile: false,
  };
}

/**
 * Normalizes and smoothly clamps a pointer delta into [-1, 1] gaze coordinates.
 */
export function clampLookVector(
  dxPx: number,
  dyPx: number,
  radiusPx: number
): { x: number; y: number } {
  const safeRadius = Math.max(60, radiusPx);
  const nx = dxPx / safeRadius;
  const ny = dyPx / safeRadius;
  const mag = Math.hypot(nx, ny);
  if (mag <= 1) {
    return { x: nx, y: ny };
  }
  return { x: nx / mag, y: ny / mag };
}

/**
 * Damped spring integrator with sub-stepping for frame-rate-independent smoothness.
 */
export function stepScalarSpring(
  spring: ScalarSpringState,
  target: number,
  stiffness: number,
  damping: number,
  dtSeconds: number
): ScalarSpringState {
  const dt = Math.min(0.05, Math.max(0.001, dtSeconds));
  const subSteps = 2;
  const h = dt / subSteps;

  let value = spring.value;
  let velocity = spring.velocity;

  for (let i = 0; i < subSteps; i++) {
    const force = (target - value) * stiffness;
    const drag = velocity * damping;
    velocity += (force - drag) * h;
    value += velocity * h;
  }

  return { value, velocity };
}

export function stepSpring2D(
  spring: Spring2DState,
  targetX: number,
  targetY: number,
  stiffness: number,
  damping: number,
  dtSeconds: number
): Spring2DState {
  const sx = stepScalarSpring(
    { value: spring.x, velocity: spring.vx },
    targetX,
    stiffness,
    damping,
    dtSeconds
  );
  const sy = stepScalarSpring(
    { value: spring.y, velocity: spring.vy },
    targetY,
    stiffness,
    damping,
    dtSeconds
  );
  return {
    x: sx.value,
    y: sy.value,
    vx: sx.velocity,
    vy: sy.velocity,
  };
}

function ep(overrides: Partial<EmotionParams>): EmotionParams {
  return {
    opennessL: 1.0,
    opennessR: 1.0,
    arcCurve: 0.0,
    eyeScale: 1.0,
    cheekBlush: 0.26,
    browTilt: 0.1,
    sparkle: 0.26,
    earPerky: 0.74,
    mouthCurve: 0.24,
    foreheadGlow: 0.2,
    lidRaise: 0.0,
    eyeAsym: 0.0,
    starEye: 0.0,
    heartEye: 0.0,
    dizzyEye: 0.0,
    ...overrides,
  };
}

export function getEmotionParams(emotion: MascotEmotion): EmotionParams {
  switch (emotion) {
    case 'happy':
      return ep({
        opennessL: 0.92,
        opennessR: 0.92,
        arcCurve: 1.0,
        eyeScale: 1.05,
        cheekBlush: 0.88,
        browTilt: 0.35,
        sparkle: 0.55,
        earPerky: 0.92,
        mouthCurve: 1.0,
        foreheadGlow: 0.35,
      });
    case 'excited':
      return ep({
        opennessL: 1.12,
        opennessR: 1.12,
        arcCurve: 0.14,
        eyeScale: 1.24,
        cheekBlush: 1.0,
        browTilt: 0.65,
        sparkle: 1.0,
        earPerky: 1.0,
        mouthCurve: 0.94,
        foreheadGlow: 0.95,
        starEye: 0.45,
      });
    case 'starry':
      return ep({
        opennessL: 1.18,
        opennessR: 1.18,
        eyeScale: 1.3,
        cheekBlush: 0.9,
        browTilt: 0.72,
        sparkle: 1.0,
        earPerky: 1.0,
        mouthCurve: 1.0,
        foreheadGlow: 1.0,
        starEye: 1.0,
      });
    case 'love':
      return ep({
        opennessL: 1.04,
        opennessR: 1.04,
        arcCurve: 0.05,
        eyeScale: 1.14,
        cheekBlush: 1.15,
        browTilt: 0.3,
        sparkle: 0.65,
        earPerky: 0.95,
        mouthCurve: 1.0,
        foreheadGlow: 0.75,
        lidRaise: 0.08,
        heartEye: 1.0,
      });
    case 'curious':
      return ep({
        opennessL: 1.12,
        opennessR: 0.86,
        eyeScale: 1.08,
        cheekBlush: 0.28,
        browTilt: 0.52,
        sparkle: 0.5,
        earPerky: 0.96,
        mouthCurve: -0.25,
        foreheadGlow: 0.45,
        eyeAsym: 0.85,
      });
    case 'smug':
      return ep({
        opennessL: 0.72,
        opennessR: 0.72,
        eyeScale: 0.98,
        cheekBlush: 0.38,
        browTilt: -0.45,
        sparkle: 0.42,
        earPerky: 0.82,
        mouthCurve: 0.56,
        foreheadGlow: 0.55,
        lidRaise: 0.46,
        eyeAsym: 0.3,
      });
    case 'mischievous':
      return ep({
        opennessL: 0.78,
        opennessR: 1.04,
        arcCurve: 0.22,
        eyeScale: 1.06,
        cheekBlush: 0.65,
        browTilt: -0.35,
        sparkle: 0.82,
        earPerky: 0.98,
        mouthCurve: 0.96,
        foreheadGlow: 0.78,
        lidRaise: 0.28,
        eyeAsym: -0.65,
        starEye: 0.25,
      });
    case 'shy':
      return ep({
        opennessL: 0.84,
        opennessR: 0.84,
        arcCurve: 0.16,
        eyeScale: 0.98,
        cheekBlush: 1.2,
        browTilt: 0.55,
        sparkle: 0.48,
        earPerky: 0.48,
        mouthCurve: 0.42,
        foreheadGlow: 0.22,
        lidRaise: 0.22,
        heartEye: 0.2,
      });
    case 'surprised':
      return ep({
        opennessL: 1.24,
        opennessR: 1.24,
        eyeScale: 1.34,
        cheekBlush: 0.32,
        browTilt: 0.85,
        sparkle: 0.45,
        earPerky: 1.0,
        mouthCurve: -0.7,
        foreheadGlow: 0.6,
      });
    case 'wink':
      return ep({
        opennessL: 0.92,
        opennessR: 1.04,
        arcCurve: 0.5,
        eyeScale: 1.05,
        cheekBlush: 0.85,
        browTilt: 0.4,
        sparkle: 0.76,
        earPerky: 0.9,
        mouthCurve: 0.88,
        foreheadGlow: 0.5,
        eyeAsym: 0.25,
        starEye: 0.15,
      });
    case 'sleepy':
      return ep({
        opennessL: 0.34,
        opennessR: 0.34,
        arcCurve: -1.0,
        eyeScale: 0.94,
        cheekBlush: 0.45,
        browTilt: -0.2,
        sparkle: 0.0,
        earPerky: 0.18,
        mouthCurve: 0.1,
        foreheadGlow: 0.08,
        lidRaise: 0.55,
      });
    case 'focused':
      return ep({
        opennessL: 0.82,
        opennessR: 0.82,
        eyeScale: 0.96,
        cheekBlush: 0.15,
        browTilt: -0.72,
        sparkle: 0.34,
        earPerky: 0.82,
        mouthCurve: 0.04,
        foreheadGlow: 0.78,
        lidRaise: 0.12,
      });
    case 'dizzy':
      return ep({
        opennessL: 1.14,
        opennessR: 1.14,
        eyeScale: 1.22,
        cheekBlush: 0.75,
        browTilt: 0.65,
        sparkle: 0.0,
        earPerky: 0.34,
        mouthCurve: -0.55,
        foreheadGlow: 0.15,
        dizzyEye: 1.0,
      });
    case 'neutral':
    default:
      return ep({});
  }
}

export function blendEmotionParams(
  current: EmotionParams,
  target: EmotionParams,
  factor: number
): EmotionParams {
  const t = clamp01(factor);
  return {
    opennessL: lerp(current.opennessL, target.opennessL, t),
    opennessR: lerp(current.opennessR, target.opennessR, t),
    arcCurve: lerp(current.arcCurve, target.arcCurve, t),
    eyeScale: lerp(current.eyeScale, target.eyeScale, t),
    cheekBlush: lerp(current.cheekBlush, target.cheekBlush, t),
    browTilt: lerp(current.browTilt, target.browTilt, t),
    sparkle: lerp(current.sparkle, target.sparkle, t),
    earPerky: lerp(current.earPerky, target.earPerky, t),
    mouthCurve: lerp(current.mouthCurve, target.mouthCurve, t),
    foreheadGlow: lerp(current.foreheadGlow, target.foreheadGlow, t),
    lidRaise: lerp(current.lidRaise, target.lidRaise, t),
    eyeAsym: lerp(current.eyeAsym, target.eyeAsym, t),
    starEye: lerp(current.starEye, target.starEye, t),
    heartEye: lerp(current.heartEye, target.heartEye, t),
    dizzyEye: lerp(current.dizzyEye, target.dizzyEye, t),
  };
}

const AUTONOMOUS_MOOD_POOL: Record<MascotZone, readonly MascotEmotion[]> = {
  hero: ['neutral', 'curious', 'happy', 'wink', 'mischievous', 'smug'],
  promise: ['curious', 'focused', 'smug', 'happy', 'starry'],
  features: ['excited', 'starry', 'wink', 'mischievous', 'curious', 'happy'],
  install: ['focused', 'excited', 'happy', 'smug', 'starry'],
  faq: ['curious', 'smug', 'shy', 'happy', 'wink'],
  ocean: ['sleepy', 'shy', 'love', 'happy', 'neutral'],
};

export function pickAutonomousEmotion(
  zone: MascotZone,
  currentEmotion: MascotEmotion,
  rng: () => number = Math.random
): MascotEmotion {
  const pool = AUTONOMOUS_MOOD_POOL[zone] ?? AUTONOMOUS_MOOD_POOL.hero;
  const filtered = pool.filter((e) => e !== currentEmotion);
  const list = filtered.length > 0 ? filtered : pool;
  return list[Math.floor(rng() * list.length) % list.length]!;
}

export const WANDER_DIRECTIONS: readonly WanderDirection[] = [
  'left',
  'right',
  'up',
  'down',
  'vertical-left-up',
  'vertical-right-up',
  'horizon-left-up',
  'horizon-right-up',
  'diagonal-left-down',
  'diagonal-right-down',
];

function inferWanderDirection(dx: number, dy: number): WanderDirection {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absY < absX * 0.28) return dx < 0 ? 'left' : 'right';
  if (absX < absY * 0.28) return dy < 0 ? 'up' : 'down';
  if (dy < 0) {
    if (absY > absX * 1.15) return dx < 0 ? 'vertical-left-up' : 'vertical-right-up';
    return dx < 0 ? 'horizon-left-up' : 'horizon-right-up';
  }
  return dx < 0 ? 'diagonal-left-down' : 'diagonal-right-down';
}

/**
 * Computes an organic, multi-directional wander waypoint (left, right, up, down,
 * vertical-left-up, vertical-right-up, horizon-left-up, etc.) safely clamped to the
 * viewport and keeping central content readable.
 */
export function computeNextWanderTarget(
  currentX: number,
  currentY: number,
  viewportWidth: number,
  viewportHeight: number,
  size: number,
  emotion: MascotEmotion,
  previousDirection: WanderDirection | null = null,
  rng: () => number = Math.random
): WanderTarget {
  const vw = Math.max(320, viewportWidth || 1440);
  const vh = Math.max(480, viewportHeight || 900);
  const isMobile = vw < 900;
  const half = size * 0.5;

  const minX = half + (isMobile ? 12 : 20);
  const maxX = Math.max(minX + 8, vw - half - (isMobile ? 12 : 20));
  const minY = half + (isMobile ? 76 : 92);
  const maxY = Math.max(minY + 8, vh - half - (isMobile ? 14 : 22));

  const sleepScale = emotion === 'sleepy' ? 0.38 : emotion === 'excited' ? 1.24 : 1.0;
  const baseH = isMobile ? Math.min(72, vw * 0.2) : Math.min(250, vw * 0.2);
  const baseV = isMobile ? Math.min(115, vh * 0.16) : Math.min(185, vh * 0.22);

  // Pick a direction different from the previous one, favoring directions with room to move
  const candidates = WANDER_DIRECTIONS.filter((dir) => dir !== previousDirection);
  const picked = candidates[Math.floor(rng() * candidates.length) % candidates.length]!;
  const amp = (0.76 + rng() * 0.52) * sleepScale;

  let dx = 0;
  let dy = 0;
  switch (picked) {
    case 'left':
      dx = -baseH * amp;
      dy = (rng() - 0.5) * baseV * 0.2;
      break;
    case 'right':
      dx = baseH * amp;
      dy = (rng() - 0.5) * baseV * 0.2;
      break;
    case 'up':
      dx = (rng() - 0.5) * baseH * 0.2;
      dy = -baseV * amp;
      break;
    case 'down':
      dx = (rng() - 0.5) * baseH * 0.2;
      dy = baseV * amp;
      break;
    case 'vertical-left-up':
      dx = -baseH * 0.4 * amp;
      dy = -baseV * 1.18 * amp;
      break;
    case 'vertical-right-up':
      dx = baseH * 0.4 * amp;
      dy = -baseV * 1.18 * amp;
      break;
    case 'horizon-left-up':
      dx = -baseH * 1.24 * amp;
      dy = -baseV * 0.38 * amp;
      break;
    case 'horizon-right-up':
      dx = baseH * 1.24 * amp;
      dy = -baseV * 0.38 * amp;
      break;
    case 'diagonal-left-down':
      dx = -baseH * 0.86 * amp;
      dy = baseV * 0.86 * amp;
      break;
    case 'diagonal-right-down':
      dx = baseH * 0.86 * amp;
      dy = baseV * 0.86 * amp;
      break;
  }

  // Occasional cross-viewport glide on wide screens along upper/lower lanes
  if (!isMobile && emotion !== 'sleepy' && rng() < 0.22) {
    const goLeft = currentX > vw * 0.5;
    dx = (goLeft ? -1 : 1) * (vw * (0.38 + rng() * 0.32));
    dy = (currentY > vh * 0.5 ? -1 : 1) * (vh * (0.14 + rng() * 0.22));
  }

  // Reflect off edges so the mascot never stalls against a viewport wall
  let nextX = currentX + dx;
  let nextY = currentY + dy;
  if (nextX < minX || nextX > maxX) {
    nextX = currentX - dx * 0.9;
  }
  if (nextY < minY || nextY > maxY) {
    nextY = currentY - dy * 0.9;
  }

  nextX = Math.min(maxX, Math.max(minX, nextX));
  nextY = Math.min(maxY, Math.max(minY, nextY));

  // On desktop, route around the central reading core toward nearest perimeter corridor
  if (vw >= 1180) {
    const coreLeft = vw * 0.16;
    const coreRight = vw * 0.84;
    const coreTop = vh * 0.22;
    const coreBottom = vh * 0.78;
    if (nextX > coreLeft && nextX < coreRight && nextY > coreTop && nextY < coreBottom) {
      const distL = nextX - coreLeft;
      const distR = coreRight - nextX;
      const distT = nextY - coreTop;
      const distB = coreBottom - nextY;
      const minDist = Math.min(distL, distR, distT, distB);
      if (minDist === distL) nextX = Math.max(minX, coreLeft - half * 0.3);
      else if (minDist === distR) nextX = Math.min(maxX, coreRight + half * 0.3);
      else if (minDist === distT) nextY = Math.max(minY, coreTop - half * 0.3);
      else nextY = Math.min(maxY, coreBottom + half * 0.3);
    }
  }

  const finalDx = nextX - currentX;
  const finalDy = nextY - currentY;
  const direction =
    Math.hypot(finalDx, finalDy) < 12 ? picked : inferWanderDirection(finalDx, finalDy);

  const durationMs =
    emotion === 'sleepy'
      ? Math.round(2700 + rng() * 1400)
      : Math.round(1350 + rng() * 1550);

  return {
    x: nextX,
    y: nextY,
    direction,
    durationMs,
  };
}

/**
 * Resolves theme-reactive colors matching NoVaY's editorial light/dark surfaces
 * and active phone accent preset. Light mode uses bright porcelain-ivory tones
 * with crisp ink eyes so the mascot stays light and airy against #F8F7F2.
 */
export function resolveMascotPalette(
  theme: ThemeMode,
  accent: PhoneAccentPreset
): MascotPalette {
  if (theme === 'dark') {
    switch (accent) {
      case 'midnight_slate':
        return {
          bodyTop: '#243040',
          bodyBottom: '#151D28',
          rim: '#38BDF8',
          contour: '#38BDF8',
          eye: '#F0F8FF',
          irisGlow: '#38BDF8',
          blush: '#F472B6',
          hanko: '#0284C7',
          earOuter: '#202B3A',
          earInner: '#38BDF8',
          spark: '#7DD3FC',
        };
      case 'warm_amber':
        return {
          bodyTop: '#332A1C',
          bodyBottom: '#1E1810',
          rim: '#F59E0B',
          contour: '#F59E0B',
          eye: '#FFF9EC',
          irisGlow: '#F59E0B',
          blush: '#FB7185',
          hanko: '#D97706',
          earOuter: '#2B2317',
          earInner: '#F59E0B',
          spark: '#FDE68A',
        };
      case 'noir_crimson':
      default:
        return {
          bodyTop: '#2F2E27',
          bodyBottom: '#1B1A15',
          rim: '#FB3758',
          contour: '#FB3758',
          eye: '#F8F7F2',
          irisGlow: '#FB3758',
          blush: '#FB3758',
          hanko: '#FB3758',
          earOuter: '#292720',
          earInner: '#FB3758',
          spark: '#EDCE56',
        };
    }
  }

  // Light mode: synchronized directly with NoVaY's light theme (#F8F7F2, #252623, #EDCE56) & active phone accent
  switch (accent) {
    case 'midnight_slate':
      return {
        bodyTop: '#F8FBFF',
        bodyBottom: '#D4E4F7',
        rim: '#0284C7',
        contour: '#7FA9D6',
        eye: '#142235',
        irisGlow: '#0284C7',
        blush: '#EC4899',
        hanko: '#0284C7',
        earOuter: '#E5EFFB',
        earInner: '#0284C7',
        spark: '#38BDF8',
      };
    case 'warm_amber':
      return {
        bodyTop: '#FFFDF6',
        bodyBottom: '#F3DFB2',
        rim: '#B45309',
        contour: '#CCA866',
        eye: '#291D0F',
        irisGlow: '#D97706',
        blush: '#FB7185',
        hanko: '#B45309',
        earOuter: '#F8EBCB',
        earInner: '#D97706',
        spark: '#F59E0B',
      };
    case 'noir_crimson':
    default:
      return {
        bodyTop: '#FFFDF7',
        bodyBottom: '#EAE1CA',
        rim: '#EDCE56',
        contour: '#BDB397',
        eye: '#252623',
        irisGlow: '#D9143C',
        blush: '#FB6A84',
        hanko: '#D9143C',
        earOuter: '#F4EFE0',
        earInner: '#D9143C',
        spark: '#EDCE56',
      };
  }
}

export type MascotActionEvent =
  | 'double-click'
  | 'petting'
  | 'drag-release'
  | 'wall-bounce'
  | 'rapid-poke'
  | 'treat-eat'
  | 'nap-wake'
  | 'cta-escort'
  | 'search-assist'
  | 'faq-tip'
  | 'theme-light'
  | 'theme-dark'
  | 'accent-change'
  | 'play-episode'
  | 'favorite-added'
  | 'tab-browse'
  | 'tab-updates';

export interface FlingStepResult {
  spring: Spring2DState;
  bouncedX: boolean;
  bouncedY: boolean;
  impactSpeed: number;
}

/**
 * Integrates free-flight fling physics with smooth air friction and elastic viewport wall bounces.
 */
export function stepFlingPhysics(
  spring: Spring2DState,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  dtSeconds: number
): FlingStepResult {
  const dt = Math.min(0.05, Math.max(0.001, dtSeconds));
  const decay = Math.pow(0.955, dt * 60);
  let vx = spring.vx * decay;
  let vy = spring.vy * decay;
  let x = spring.x + vx * dt;
  let y = spring.y + vy * dt;

  let bouncedX = false;
  let bouncedY = false;
  let impactSpeed = 0;

  if (x < minX) {
    impactSpeed = Math.max(impactSpeed, Math.abs(vx));
    x = minX;
    vx = Math.abs(vx) * 0.72;
    bouncedX = true;
  } else if (x > maxX) {
    impactSpeed = Math.max(impactSpeed, Math.abs(vx));
    x = maxX;
    vx = -Math.abs(vx) * 0.72;
    bouncedX = true;
  }

  if (y < minY) {
    impactSpeed = Math.max(impactSpeed, Math.abs(vy));
    y = minY;
    vy = Math.abs(vy) * 0.72;
    bouncedY = true;
  } else if (y > maxY) {
    impactSpeed = Math.max(impactSpeed, Math.abs(vy));
    y = maxY;
    vy = -Math.abs(vy) * 0.72;
    bouncedY = true;
  }

  return {
    spring: { x, y, vx, vy },
    bouncedX,
    bouncedY,
    impactSpeed,
  };
}

export interface RectLike {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

export function computeDomPerchTarget(
  rect: RectLike,
  mode: 'top-corner' | 'left-side' | 'right-side',
  viewportWidth: number,
  viewportHeight: number,
  size: number
): { x: number; y: number } {
  const half = size * 0.5;
  const minX = half + 12;
  const maxX = Math.max(minX + 4, viewportWidth - half - 12);
  const minY = half + 70;
  const maxY = Math.max(minY + 4, viewportHeight - half - 14);

  let rawX = rect.right - half * 0.35;
  let rawY = rect.top - half * 0.32;

  if (mode === 'left-side') {
    rawX = rect.left - half * 0.85;
    rawY = rect.top + rect.height * 0.45;
  } else if (mode === 'right-side') {
    rawX = rect.right + half * 0.85;
    rawY = rect.top + rect.height * 0.45;
  }

  return {
    x: Math.min(maxX, Math.max(minX, rawX)),
    y: Math.min(maxY, Math.max(minY, rawY)),
  };
}

export function resolveManpuForEmotion(
  emotion: MascotEmotion,
  options: {
    scouting?: boolean;
    playingMusic?: boolean;
    searching?: boolean;
    faqOpen?: boolean;
  } = {}
): ManpuType {
  if (emotion === 'dizzy') return 'dizzy';
  if (options.playingMusic) return 'note';
  if (options.searching || options.faqOpen) return 'bulb';
  if (options.scouting) return 'question';

  switch (emotion) {
    case 'curious':
      return 'question';
    case 'surprised':
      return 'exclaim';
    case 'love':
      return 'heart';
    case 'shy':
      return 'sweat';
    default:
      return 'none';
  }
}

export interface AnimeReaction {
  emotion: MascotEmotion;
  message: string;
}

export function getAnimeReaction(
  animeId: string,
  action: 'open' | 'play',
  variantIndex: number = 0
): AnimeReaction {
  const pool = ANIME_DIALOGUE[animeId] ?? ANIME_DIALOGUE.default!;
  const picked = pool[Math.abs(Math.floor(variantIndex)) % pool.length]!;
  return {
    emotion: action === 'play' && picked.emotion === 'curious' ? 'excited' : picked.emotion,
    message: picked.message,
  };
}

export function getTimeOfDayGreeting(
  hour: number,
  visits: number = 1
): { emotion: MascotEmotion; message: string } | null {
  if (hour >= 23 || hour < 5) {
    return TIME_GREETING_POOL.lateNight[0]!;
  }
  if (visits >= 2) {
    return TIME_GREETING_POOL.returning[0]!;
  }
  return null;
}

export function getMascotActionMessage(
  action: MascotActionEvent,
  variantIndex: number = 0
): string {
  const options = ACTION_DIALOGUE[action] ?? EMOTION_DIALOGUE.neutral;
  return options[Math.abs(Math.floor(variantIndex)) % options.length]!;
}

export function getMascotReactionMessage(
  emotion: MascotEmotion,
  zone: MascotZone,
  variantIndex: number = 0
): string {
  const bonus = ZONE_EMOTION_BONUSES[`${emotion}:${zone}`];
  const base = EMOTION_DIALOGUE[emotion] ?? EMOTION_DIALOGUE.neutral;
  const options = bonus ? [...bonus, ...base] : base;
  return options[Math.abs(Math.floor(variantIndex)) % options.length]!;
}
