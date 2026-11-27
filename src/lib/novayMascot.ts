import {
  EmotionParams,
  ManpuType,
  MascotActionEvent,
  MascotEmotion,
  MascotPalette,
  MascotState,
  MascotZone,
  ScalarSpringState,
  Spring2DState,
  WanderDirection,
  blendEmotionParams,
  clampLookVector,
  computeDomPerchTarget,
  computeNextWanderTarget,
  computeScrollChoreography,
  createDialogueDeck,
  getEmotionParams,
  pickAutonomousEmotion,
  resolveManpuForEmotion,
  resolveMascotPalette,
  stepFlingPhysics,
  stepScalarSpring,
  stepSpring2D,
} from './mascotEngine';
import type { PhoneAccentPreset, PhoneTab, ThemeMode } from './novayState';

export interface NovayMascotController {
  setTheme: (theme: ThemeMode, accent: PhoneAccentPreset, announce?: boolean) => void;
  pulseEmotion: (emotion: MascotEmotion, durationMs?: number, message?: string) => void;
  reactAction: (
    emotion: MascotEmotion,
    action: MascotActionEvent,
    durationMs?: number
  ) => void;
  escortElement: (
    el: HTMLElement | null,
    mode?: 'top-corner' | 'left-side' | 'right-side',
    action?: MascotActionEvent,
    emotion?: MascotEmotion
  ) => void;
  notifyPlayback: (playing: boolean) => void;
  notifySearch: (active: boolean, queryLength?: number) => void;
  notifyPhoneTab: (tab: PhoneTab) => void;
  reactAnime: (animeId: string, action: 'open' | 'play') => void;
  dropTreat: () => void;
  dismissTour: () => void;
  setVisible: (visible: boolean) => void;
  destroy: () => void;
}

const VERT_SRC = `
attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision highp float;

uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_look;
uniform float u_blink;
uniform float u_openL;
uniform float u_openR;
uniform float u_arcCurve;
uniform float u_wink;
uniform float u_eyeScale;
uniform float u_blush;
uniform float u_browTilt;
uniform float u_sparkle;
uniform float u_mouthCurve;
uniform float u_foreheadGlow;
uniform float u_lidRaise;
uniform float u_eyeAsym;
uniform float u_starEye;
uniform float u_heartEye;
uniform float u_dizzyEye;
uniform float u_isLight;

uniform vec3 u_bodyTop;
uniform vec3 u_bodyBottom;
uniform vec3 u_rim;
uniform vec3 u_contour;
uniform vec3 u_eye;
uniform vec3 u_irisGlow;
uniform vec3 u_blushCol;
uniform vec3 u_sparkCol;

vec3 orient(vec3 p, vec2 look) {
  float yaw = look.x * 0.90;
  float pitch = -look.y * 0.74;
  float cy = cos(yaw);
  float sy = sin(yaw);
  float cp = cos(pitch);
  float sp = sin(pitch);
  vec3 q = vec3(p.x, p.y * cp - p.z * sp, p.y * sp + p.z * cp);
  return vec3(q.x * cy + q.z * sy, q.y, -q.x * sy + q.z * cy);
}

// 2D Heart SDF centered around origin, pointing upward
float sdHeart(vec2 p) {
  p.x = abs(p.x);
  if (p.y + p.x > 1.0) {
    return sqrt(dot(p - vec2(0.25, 0.75), p - vec2(0.25, 0.75))) - sqrt(2.0) / 4.0;
  }
  return sqrt(min(
    dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)),
    dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0))
  )) * sign(p.x - p.y);
}

// Evaluates a single expressive eye on the sphere surface and returns
// vec4(mainEyeMask, irisGlowMask, catchlightMask, starOrHeartMask)
vec4 evalEye(
  vec3 n,
  vec3 e,
  vec3 right,
  vec3 up,
  float openVal,
  float arcVal,
  float eyeScale,
  float browTilt,
  float sparkle,
  float lidRaise,
  float starEye,
  float heartEye,
  float dizzyEye,
  float sideSign
) {
  float facing = dot(n, e);
  float vis = smoothstep(0.08, 0.32, facing);
  if (vis <= 0.001) return vec4(0.0);

  float x = dot(n, right) - dot(e, right);
  float y = dot(n, up) - dot(e, up);

  // 1) Capsule / Round Eye SDF
  float blinkClosed = u_blink;
  float effOpen = max(0.08, openVal * (1.0 - blinkClosed * 0.94));
  float halfH = mix(0.010, 0.118 * effOpen * eyeScale, 1.0 - blinkClosed * 0.88);
  float rad = mix(0.056, 0.068, blinkClosed) * mix(1.0, 1.16, max(0.0, eyeScale - 1.0));
  float cy = y - clamp(y, -halfH, halfH);
  float dCap = length(vec2(x * 0.96, cy)) - rad;

  if (browTilt < -0.05) {
    float slant = y - (0.046 + x * sideSign * 0.36 * (-browTilt));
    dCap = max(dCap, slant);
  }
  if (lidRaise > 0.02) {
    float lidLine = y - mix(0.14, 0.014, lidRaise);
    dCap = max(dCap, lidLine);
  }
  float capMask = (1.0 - smoothstep(-0.011, 0.011, dCap)) * vis;

  // Expressive brow stroke
  float browMask = 0.0;
  if (abs(browTilt) > 0.22 || lidRaise > 0.28) {
    float bSlope = browTilt * 0.24 * sideSign;
    float by = 0.145 * eyeScale + (browTilt * 0.024) - lidRaise * 0.035 + x * bSlope;
    float dBrow = length(vec2(max(0.0, abs(x) - 0.058), y - by)) - 0.011;
    browMask = (1.0 - smoothstep(-0.007, 0.007, dBrow)) * vis * 0.72;
  }

  // Iris tint, glints, 4-point star pupil, or heart highlight
  float irisMask = 0.0;
  float glintMask = 0.0;
  float specialMask = 0.0;
  if (effOpen > 0.40 && blinkClosed < 0.35 && dizzyEye < 0.45) {
    float dIris = length(vec2(x, y + 0.060 * effOpen)) - (rad * 0.88);
    irisMask = capMask * (1.0 - smoothstep(-0.016, 0.026, dIris)) * 0.52;

    float gx = x - 0.022;
    float gy = y - 0.044 * effOpen;
    float dGlint1 = length(vec2(gx, gy)) - (0.019 + sparkle * 0.006);
    float dGlint2 = length(vec2(x + 0.022, y + 0.032 * effOpen)) - (0.010 + sparkle * 0.004);

    float starBoost = max(smoothstep(0.54, 1.0, sparkle) * 0.65, starEye);
    float dStar = min(
      max(abs(x) - (0.008 + starEye * 0.006), abs(y) - (0.048 * starBoost + 0.01)),
      max(abs(y) - (0.008 + starEye * 0.006), abs(x) - (0.046 * starBoost + 0.01))
    );
    float starCentre = 1.0 - smoothstep(-0.007, 0.007, dStar);
    float normGlint = (1.0 - smoothstep(-0.006, 0.006, dGlint1)) +
                      (1.0 - smoothstep(-0.006, 0.006, dGlint2)) * (0.45 + sparkle * 0.55);

    float heartVal = 0.0;
    if (heartEye > 0.04) {
      vec2 hp = vec2(x, y + 0.045) / 0.085;
      float dHeart = sdHeart(hp);
      heartVal = (1.0 - smoothstep(-0.08, 0.08, dHeart)) * heartEye;
    }

    glintMask = capMask * normGlint * (1.0 - max(starEye, heartEye) * 0.5);
    specialMask = capMask * max(starCentre * starEye, heartVal);
  }

  // 2) Happy Crescent Arc (^ ^)
  float happyArcR = 0.108 * eyeScale;
  float dHappyRing = abs(length(vec2(x * 0.90, y + 0.058)) - happyArcR) - 0.026;
  float dHappyClip = -y - 0.014;
  float dHappy = max(dHappyRing, dHappyClip);
  float happyMask = (1.0 - smoothstep(-0.011, 0.011, dHappy)) * vis;

  // 3) Sleepy Cozy Arc (v v)
  float sleepyArcR = 0.108;
  float dSleepyRing = abs(length(vec2(x * 0.90, y - 0.058)) - sleepyArcR) - 0.022;
  float dSleepyClip = y - 0.014;
  float dSleepy = max(dSleepyRing, dSleepyClip);
  float sleepyMask = (1.0 - smoothstep(-0.011, 0.011, dSleepy)) * vis;

  float happyWeight = smoothstep(0.15, 0.85, arcVal);
  float sleepyWeight = smoothstep(0.15, 0.85, -arcVal);
  float capWeight = clamp(1.0 - happyWeight - sleepyWeight, 0.0, 1.0);

  float finalEye = capMask * capWeight + happyMask * happyWeight + sleepyMask * sleepyWeight;

  // 4) Spinning Anime Spiral Eyes (@ @)
  if (dizzyEye > 0.04) {
    float rSpiral = length(vec2(x, y));
    float dDisc = rSpiral - (0.098 * eyeScale);
    float discMask = (1.0 - smoothstep(-0.012, 0.012, dDisc)) * vis;
    float safeX = (abs(x) + abs(y)) < 0.0002 ? 0.0002 : x;
    float ang = atan(y, safeX);
    float wave = 0.5 + 0.5 * sin(rSpiral * 86.0 - u_time * 13.0 + ang * sideSign);
    float spiralMask = discMask * smoothstep(0.28, 0.68, wave);
    finalEye = mix(finalEye, spiralMask, smoothstep(0.05, 0.85, dizzyEye));
  }

  finalEye = max(finalEye, browMask);
  float activeSpec = clamp(1.0 - dizzyEye, 0.0, 1.0);
  return vec4(
    clamp(finalEye, 0.0, 1.0),
    clamp(irisMask * capWeight * activeSpec, 0.0, 1.0),
    clamp(glintMask * capWeight * activeSpec, 0.0, 1.0),
    clamp(specialMask * capWeight * activeSpec, 0.0, 1.0)
  );
}

void main() {
  vec2 uv = (gl_FragCoord.xy / u_resolution.xy) * 2.0 - 1.0;
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  uv.x *= aspect;

  float radius = 0.91;
  vec2 p = uv / radius;
  float r2 = dot(p, p);
  float dist = sqrt(max(r2, 0.0));
  float edge = 1.0 - smoothstep(0.982, 1.012, dist);
  if (edge <= 0.001) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float z = sqrt(max(1.0 - r2, 0.0));
  vec3 n = normalize(vec3(p, z));

  vec2 look = u_look;
  float lm = length(look);
  if (lm > 1.0) look /= lm;

  float shadeGrad = smoothstep(-0.72, 0.85, n.y * 0.68 - n.x * 0.34 + 0.16);
  vec3 body = mix(u_bodyBottom, u_bodyTop, shadeGrad);

  float fresnel = pow(1.0 - max(n.z, 0.0), 2.35);
  float shimmer = 0.88 + 0.12 * sin(u_time * 1.9 + n.x * 2.2);
  float rimStrength = mix(0.46, 0.30, u_isLight);
  body = mix(body, u_rim, clamp(fresnel * rimStrength * shimmer, 0.0, 0.54));

  float contourBand = smoothstep(0.918, 0.966, dist) * (1.0 - smoothstep(0.978, 1.005, dist));
  float contourMix = mix(0.42, 0.78, u_isLight);
  body = mix(body, u_contour, clamp(contourBand * contourMix, 0.0, 0.86));

  float spec = pow(max(dot(n, normalize(vec3(-0.38, 0.56, 0.74))), 0.0), 12.0);
  body += vec3(mix(0.085, 0.14, u_isLight)) * spec;

  vec3 right = orient(vec3(1.0, 0.0, 0.0), look);
  vec3 up = orient(vec3(0.0, 1.0, 0.0), look);

  // Kitsune forehead diamond seal
  if (u_foreheadGlow > 0.02) {
    vec3 fh = orient(normalize(vec3(0.0, 0.36, 0.93)), look);
    float fhVis = smoothstep(0.18, 0.48, dot(n, fh));
    float fx = dot(n, right) - dot(fh, right);
    float fy = dot(n, up) - dot(fh, up);
    float dCrest = abs(fx) * 1.25 + abs(fy) * 0.92;
    float crestMask = (1.0 - smoothstep(0.028, 0.044, dCrest)) * fhVis;
    float crestPulse = 0.75 + 0.25 * sin(u_time * 3.0);
    body = mix(body, u_rim, clamp(crestMask * 0.64 * u_foreheadGlow * crestPulse, 0.0, 0.75));
  }

  // Soft anime cheek blush
  if (u_blush > 0.01) {
    vec3 cL = orient(normalize(vec3(-0.48, -0.20, 0.86)), look);
    vec3 cR = orient(normalize(vec3(0.48, -0.20, 0.86)), look);
    float dBL = length(vec2((dot(n, right) - dot(cL, right)) * 0.70, dot(n, up) - dot(cL, up)));
    float dBR = length(vec2((dot(n, right) - dot(cR, right)) * 0.70, dot(n, up) - dot(cR, up)));
    float blushL = smoothstep(0.15, 0.0, dBL) * smoothstep(0.12, 0.45, dot(n, cL));
    float blushR = smoothstep(0.15, 0.0, dBR) * smoothstep(0.12, 0.45, dot(n, cR));
    float blushAmt = clamp((blushL + blushR) * 0.56 * u_blush, 0.0, 0.72);
    body = mix(body, u_blushCol, blushAmt);
  }

  // Subtle Kitsune cheek whisker marks
  vec3 wL = orient(normalize(vec3(-0.62, -0.11, 0.77)), look);
  vec3 wR = orient(normalize(vec3(0.62, -0.11, 0.77)), look);
  float wVisL = smoothstep(0.16, 0.42, dot(n, wL));
  float wVisR = smoothstep(0.16, 0.42, dot(n, wR));
  float wMask = 0.0;
  if (wVisL > 0.01) {
    float wx = dot(n, right) - dot(wL, right);
    float wy = dot(n, up) - dot(wL, up);
    float dW1 = length(vec2(max(0.0, abs(wx) - 0.042), wy - 0.018 - wx * 0.18)) - 0.0065;
    float dW2 = length(vec2(max(0.0, abs(wx) - 0.036), wy + 0.022 + wx * 0.14)) - 0.0065;
    wMask = max(wMask, (1.0 - smoothstep(-0.005, 0.005, min(dW1, dW2))) * wVisL * 0.34);
  }
  if (wVisR > 0.01) {
    float wx = dot(n, right) - dot(wR, right);
    float wy = dot(n, up) - dot(wR, up);
    float dW1 = length(vec2(max(0.0, abs(wx) - 0.042), wy - 0.018 + wx * 0.18)) - 0.0065;
    float dW2 = length(vec2(max(0.0, abs(wx) - 0.036), wy + 0.022 - wx * 0.14)) - 0.0065;
    wMask = max(wMask, (1.0 - smoothstep(-0.005, 0.005, min(dW1, dW2))) * wVisR * 0.34);
  }
  body = mix(body, u_contour, clamp(wMask, 0.0, 0.42));

  vec3 eL = orient(normalize(vec3(-0.31, 0.06, 1.0)), look);
  vec3 eR = orient(normalize(vec3(0.31, 0.06, 1.0)), look);

  float arcL = mix(u_arcCurve, 1.0, u_wink);
  float arcR = mix(u_arcCurve, 0.0, u_wink * 0.65);

  float browL = u_browTilt + u_eyeAsym * 0.55;
  float browR = u_browTilt - u_eyeAsym * 0.55;
  float scaleL = u_eyeScale * (1.0 + max(0.0, u_eyeAsym) * 0.14);
  float scaleR = u_eyeScale * (1.0 + max(0.0, -u_eyeAsym) * 0.14);

  vec4 resL = evalEye(
    n, eL, right, up, u_openL, arcL, scaleL, browL, u_sparkle,
    u_lidRaise, u_starEye, u_heartEye, u_dizzyEye, -1.0
  );
  vec4 resR = evalEye(
    n, eR, right, up, u_openR, arcR, scaleR, browR, u_sparkle,
    u_lidRaise, u_starEye, u_heartEye, u_dizzyEye, 1.0
  );

  float eyeMask = max(resL.x, resR.x);
  float irisGlow = max(resL.y, resR.y);
  float glint = max(resL.z, resR.z);
  float special = max(resL.w, resR.w);

  // Kitsune expression mouth
  float mouthMask = 0.0;
  vec3 mPos = orient(normalize(vec3(0.0, -0.21, 0.97)), look);
  float mVis = smoothstep(0.18, 0.45, dot(n, mPos));
  if (mVis > 0.001) {
    float mx = dot(n, right) - dot(mPos, right);
    float my = dot(n, up) - dot(mPos, up);

    float smileAmt = smoothstep(0.16, 0.9, u_mouthCurve);
    if (smileAmt > 0.01) {
      float asymTilt = u_lidRaise * mx * 0.14;
      float curveY = -0.022 + abs(mx) * 0.28 - cos(mx * 28.0) * 0.008 + asymTilt;
      float dSmile = length(vec2(max(0.0, abs(mx) - 0.068), my - curveY)) - 0.012;
      mouthMask = max(mouthMask, (1.0 - smoothstep(-0.007, 0.007, dSmile)) * mVis * smileAmt * 0.82);
    }

    float surpAmt = smoothstep(-0.14, -0.6, u_mouthCurve);
    if (surpAmt > 0.01) {
      float dO = abs(length(vec2(mx * 1.15, my + 0.012)) - 0.028) - 0.010;
      mouthMask = max(mouthMask, (1.0 - smoothstep(-0.007, 0.007, dO)) * mVis * surpAmt * 0.85);
    }
  }

  vec3 eyeColor = mix(u_eye, u_irisGlow, irisGlow);
  eyeColor = mix(eyeColor, mix(u_rim, vec3(1.0), 0.85), clamp(glint, 0.0, 0.94));
  vec3 specialCol = mix(u_sparkCol, u_blushCol, u_heartEye);
  eyeColor = mix(eyeColor, specialCol, clamp(special, 0.0, 0.96));

  float featureMask = clamp(max(eyeMask, mouthMask), 0.0, 1.0);
  vec3 featureColor = mix(u_eye, eyeColor, smoothstep(0.0, 0.5, eyeMask));
  vec3 col = mix(body, featureColor, featureMask);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), edge);
}
`;

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const parsed = Number.parseInt(full, 16);
  if (Number.isNaN(parsed)) return [0.95, 0.94, 0.91];
  return [
    ((parsed >> 16) & 255) / 255,
    ((parsed >> 8) & 255) / 255,
    (parsed & 255) / 255,
  ];
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

const CLICK_EMOTION_CYCLE: MascotEmotion[] = [
  'wink',
  'happy',
  'starry',
  'love',
  'curious',
  'smug',
  'mischievous',
  'shy',
  'excited',
  'surprised',
  'focused',
];

const MANPU_MARKUP: Record<ManpuType, string> = {
  none: '',
  question: '<span>?</span>',
  exclaim: '<span>!</span>',
  heart: '<span>♡</span>',
  note: '<span>♪</span>',
  sweat: '<span class="is-sweat">💧</span>',
  bulb: '<span>✦</span>',
  dizzy: '<span>@</span>',
};

const BOND_STORAGE_KEY = 'novay-noa-bond';

interface NoaBondState {
  visits: number;
  pets: number;
  treats: number;
}

function readBondState(): NoaBondState {
  try {
    const raw = window.localStorage.getItem(BOND_STORAGE_KEY);
    if (!raw) return { visits: 0, pets: 0, treats: 0 };
    const parsed = JSON.parse(raw) as Partial<NoaBondState>;
    return {
      visits: Number.isFinite(parsed.visits) ? Math.max(0, Number(parsed.visits)) : 0,
      pets: Number.isFinite(parsed.pets) ? Math.max(0, Number(parsed.pets)) : 0,
      treats: Number.isFinite(parsed.treats) ? Math.max(0, Number(parsed.treats)) : 0,
    };
  } catch {
    return { visits: 0, pets: 0, treats: 0 };
  }
}

function writeBondState(bond: NoaBondState): void {
  try {
    window.localStorage.setItem(BOND_STORAGE_KEY, JSON.stringify(bond));
  } catch {
    // Ignore storage failures
  }
}

const BASE_STAGE_SIZE = 112;
const POINTER_ATTENTION_MS = 1600;
const POINTER_ATTENTION_RADIUS_PX = 250;
const IDLE_NAP_MS = 16_000;

export function mountNovayMascot(
  hostEl: HTMLElement,
  initialTheme: ThemeMode,
  initialAccent: PhoneAccentPreset
): NovayMascotController {
  let theme: ThemeMode = initialTheme;
  let accent: PhoneAccentPreset = initialAccent;
  let palette: MascotPalette = resolveMascotPalette(theme, accent);
  type RgbTuple = [number, number, number];
  let paletteRgb: {
    top: RgbTuple;
    bot: RgbTuple;
    rim: RgbTuple;
    contour: RgbTuple;
    eye: RgbTuple;
    iris: RgbTuple;
    blush: RgbTuple;
    spark: RgbTuple;
  } = {
    top: hexToRgb(palette.bodyTop),
    bot: hexToRgb(palette.bodyBottom),
    rim: hexToRgb(palette.rim),
    contour: hexToRgb(palette.contour),
    eye: hexToRgb(palette.eye),
    iris: hexToRgb(palette.irisGlow),
    blush: hexToRgb(palette.blush),
    spark: hexToRgb(palette.spark),
  };

  const bond = readBondState();
  bond.visits += 1;
  writeBondState(bond);

  hostEl.innerHTML = `
    <div class="mascot-trail" id="mascot-trail" aria-hidden="true">
      <span class="mascot-trail-dot"></span>
      <span class="mascot-trail-dot"></span>
      <span class="mascot-trail-dot"></span>
      <span class="mascot-trail-dot"></span>
    </div>
    <div class="mascot-treat" id="mascot-treat" hidden aria-hidden="true">
      <span class="mascot-treat-mochi">🍡</span>
    </div>
    <div class="mascot-spring-shell" id="mascot-spring-shell">
      <div class="mascot-float-rig" id="mascot-float-rig" aria-hidden="true">
        <div class="mascot-aura" id="mascot-aura"></div>

        <svg class="mascot-tail-svg" id="mascot-tail-svg" viewBox="0 0 96 96" fill="none">
          <path class="mascot-tail-outer" d="M 78 68 C 56 84 26 80 14 58 C 4 40 16 18 32 22 C 26 36 30 50 48 56 C 60 60 72 56 82 60 Z" />
          <path class="mascot-tail-tip" d="M 14 58 C 8 44 14 26 28 22 C 22 34 24 44 33 50 C 25 56 18 59 14 58 Z" />
        </svg>

        <svg class="mascot-hanko-ring" viewBox="0 0 256 256" fill="none">
          <path class="mascot-hanko-arc" d="M 155.95 23.68 A 108 108 0 0 1 221.53 182 L 212.87 177 A 98 98 0 0 0 153.36 33.34 Z" />
          <path class="mascot-hanko-arc" d="M 100.05 232.32 A 108 108 0 0 1 34.47 74 L 43.13 79 A 98 98 0 0 0 102.64 222.66 Z" />
          <polygon class="mascot-spark-gem" points="214,44 221,54 214,64 207,54" />
          <polygon class="mascot-spark-gem is-secondary" points="42,196 47,203 42,210 37,203" />
        </svg>

        <div class="mascot-orbit-motes" aria-hidden="true">
          <span class="mascot-mote is-a"></span>
          <span class="mascot-mote is-b"></span>
        </div>

        <svg class="mascot-ears-svg" viewBox="0 0 120 120" fill="none">
          <g class="mascot-ear mascot-ear-left">
            <path class="mascot-ear-outer" d="M 23 45 Q 15 24 14 9 Q 31 15 46 27 Z" />
            <path class="mascot-ear-inner" d="M 25 40 Q 20 26 20 17 Q 31 21 40 28 Z" />
          </g>
          <g class="mascot-ear mascot-ear-right">
            <path class="mascot-ear-outer" d="M 97 45 Q 105 24 106 9 Q 89 15 74 27 Z" />
            <path class="mascot-ear-inner" d="M 95 40 Q 100 26 100 17 Q 89 21 80 28 Z" />
          </g>
        </svg>

        <div class="mascot-core-surface">
          <span class="mascot-fallback" id="mascot-fallback">
            <span class="mascot-fb-eye left"></span>
            <span class="mascot-fb-eye right"></span>
          </span>
          <canvas class="mascot-webgl" id="mascot-webgl"></canvas>
        </div>

        <div class="mascot-manpu" id="mascot-manpu" data-manpu="none" aria-hidden="true"></div>

        <div class="mascot-spark-burst" id="mascot-spark-burst">
          <span></span><span></span><span></span><span></span>
        </div>

        <div class="mascot-sleep-zzz">
          <span>z</span><span>z</span>
        </div>
      </div>
      <button
        type="button"
        class="mascot-core-btn"
        id="mascot-core-btn"
        aria-label="Interagir avec Noa, la mascotte NoVaY (clic, double-clic, glisser-lancer, clic droit pour friandise)"
      ></button>
      <div class="mascot-bubble" id="mascot-bubble" role="status" aria-live="polite" hidden>
        <span class="mascot-bubble-text" id="mascot-bubble-text"></span>
        <button type="button" class="mascot-bubble-action" id="mascot-tour-btn" hidden></button>
      </div>
    </div>
  `;

  const shellEl = hostEl.querySelector<HTMLElement>('#mascot-spring-shell')!;
  const floatRigEl = hostEl.querySelector<HTMLElement>('#mascot-float-rig')!;
  const coreBtn = hostEl.querySelector<HTMLButtonElement>('#mascot-core-btn')!;
  const fallbackEl = hostEl.querySelector<HTMLElement>('#mascot-fallback')!;
  const canvas = hostEl.querySelector<HTMLCanvasElement>('#mascot-webgl')!;
  const bubbleEl = hostEl.querySelector<HTMLElement>('#mascot-bubble')!;
  const bubbleTextEl = hostEl.querySelector<HTMLElement>('#mascot-bubble-text')!;
  const tourBtn = hostEl.querySelector<HTMLButtonElement>('#mascot-tour-btn')!;
  const sparkBurstEl = hostEl.querySelector<HTMLElement>('#mascot-spark-burst')!;
  const manpuEl = hostEl.querySelector<HTMLElement>('#mascot-manpu')!;
  const treatEl = hostEl.querySelector<HTMLElement>('#mascot-treat')!;
  const trailDots = Array.from(hostEl.querySelectorAll<HTMLElement>('.mascot-trail-dot'));
  const trailLastAlpha = trailDots.map(() => -1);
  const fbEyes = Array.from(fallbackEl.querySelectorAll<HTMLElement>('.mascot-fb-eye'));

  const syncPaletteCss = () => {
    palette = resolveMascotPalette(theme, accent);
    paletteRgb = {
      top: hexToRgb(palette.bodyTop),
      bot: hexToRgb(palette.bodyBottom),
      rim: hexToRgb(palette.rim),
      contour: hexToRgb(palette.contour),
      eye: hexToRgb(palette.eye),
      iris: hexToRgb(palette.irisGlow),
      blush: hexToRgb(palette.blush),
      spark: hexToRgb(palette.spark),
    };
    hostEl.dataset.mascotTheme = theme;
    hostEl.dataset.mascotAccent = accent;
    hostEl.style.setProperty('--mascot-body-top', palette.bodyTop);
    hostEl.style.setProperty('--mascot-body-bottom', palette.bodyBottom);
    hostEl.style.setProperty('--mascot-rim', palette.rim);
    hostEl.style.setProperty('--mascot-contour', palette.contour);
    hostEl.style.setProperty('--mascot-eye', palette.eye);
    hostEl.style.setProperty('--mascot-hanko', palette.hanko);
    hostEl.style.setProperty('--mascot-ear-outer', palette.earOuter);
    hostEl.style.setProperty('--mascot-ear-inner', palette.earInner);
    hostEl.style.setProperty('--mascot-blush', palette.blush);
    hostEl.style.setProperty('--mascot-spark', palette.spark);
  };
  syncPaletteCss();

  // Optional muted-by-default Web Audio Kitsune chime (Alt+M or M when focused)
  let soundEnabled = false;
  let audioCtx: AudioContext | null = null;
  const playKitsuneChime = (
    kind: 'click' | 'spin' | 'bounce' | 'treat' | 'dizzy' | 'wake'
  ) => {
    if (!soundEnabled || mqReduce.matches) return;
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioCtx) audioCtx = new AudioCtor();
      if (audioCtx.state === 'suspended') {
        void audioCtx.resume();
      }
      const now = audioCtx.currentTime;
      const seq =
        kind === 'spin' || kind === 'treat'
          ? [784, 987.77, 1174.66]
          : kind === 'dizzy'
          ? [659.25, 587.33, 523.25]
          : kind === 'bounce'
          ? [440, 659.25]
          : kind === 'wake'
          ? [523.25, 783.99]
          : [783.99, 1046.5];

      seq.forEach((freq, idx) => {
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = kind === 'dizzy' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.055);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.035, now + idx * 0.055 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + 0.16);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + idx * 0.055);
        osc.stop(now + idx * 0.055 + 0.18);
      });
    } catch {
      // Ignore audio errors
    }
  };

  // WebGL initialization
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    powerPreference: 'high-performance',
  });

  let vs: WebGLShader | null = null;
  let fs: WebGLShader | null = null;
  let program: WebGLProgram | null = null;
  let buffer: WebGLBuffer | null = null;
  let hasGl = false;
  let contextLost = false;

  let uResolution: WebGLUniformLocation | null = null;
  let uTime: WebGLUniformLocation | null = null;
  let uLook: WebGLUniformLocation | null = null;
  let uBlink: WebGLUniformLocation | null = null;
  let uOpenL: WebGLUniformLocation | null = null;
  let uOpenR: WebGLUniformLocation | null = null;
  let uArcCurve: WebGLUniformLocation | null = null;
  let uWink: WebGLUniformLocation | null = null;
  let uEyeScale: WebGLUniformLocation | null = null;
  let uBlush: WebGLUniformLocation | null = null;
  let uBrowTilt: WebGLUniformLocation | null = null;
  let uSparkle: WebGLUniformLocation | null = null;
  let uMouthCurve: WebGLUniformLocation | null = null;
  let uForeheadGlow: WebGLUniformLocation | null = null;
  let uLidRaise: WebGLUniformLocation | null = null;
  let uEyeAsym: WebGLUniformLocation | null = null;
  let uStarEye: WebGLUniformLocation | null = null;
  let uHeartEye: WebGLUniformLocation | null = null;
  let uDizzyEye: WebGLUniformLocation | null = null;
  let uIsLight: WebGLUniformLocation | null = null;
  let uBodyTop: WebGLUniformLocation | null = null;
  let uBodyBottom: WebGLUniformLocation | null = null;
  let uRim: WebGLUniformLocation | null = null;
  let uContour: WebGLUniformLocation | null = null;
  let uEye: WebGLUniformLocation | null = null;
  let uIrisGlow: WebGLUniformLocation | null = null;
  let uBlushCol: WebGLUniformLocation | null = null;
  let uSparkCol: WebGLUniformLocation | null = null;

  const initGl = (): boolean => {
    if (!gl) return false;
    vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return false;

    const prog = gl.createProgram();
    if (!prog) return false;
    program = prog;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;

    gl.useProgram(prog);
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const posLoc = gl.getAttribLocation(prog, 'a_position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    uResolution = gl.getUniformLocation(prog, 'u_resolution');
    uTime = gl.getUniformLocation(prog, 'u_time');
    uLook = gl.getUniformLocation(prog, 'u_look');
    uBlink = gl.getUniformLocation(prog, 'u_blink');
    uOpenL = gl.getUniformLocation(prog, 'u_openL');
    uOpenR = gl.getUniformLocation(prog, 'u_openR');
    uArcCurve = gl.getUniformLocation(prog, 'u_arcCurve');
    uWink = gl.getUniformLocation(prog, 'u_wink');
    uEyeScale = gl.getUniformLocation(prog, 'u_eyeScale');
    uBlush = gl.getUniformLocation(prog, 'u_blush');
    uBrowTilt = gl.getUniformLocation(prog, 'u_browTilt');
    uSparkle = gl.getUniformLocation(prog, 'u_sparkle');
    uMouthCurve = gl.getUniformLocation(prog, 'u_mouthCurve');
    uForeheadGlow = gl.getUniformLocation(prog, 'u_foreheadGlow');
    uLidRaise = gl.getUniformLocation(prog, 'u_lidRaise');
    uEyeAsym = gl.getUniformLocation(prog, 'u_eyeAsym');
    uStarEye = gl.getUniformLocation(prog, 'u_starEye');
    uHeartEye = gl.getUniformLocation(prog, 'u_heartEye');
    uDizzyEye = gl.getUniformLocation(prog, 'u_dizzyEye');
    uIsLight = gl.getUniformLocation(prog, 'u_isLight');
    uBodyTop = gl.getUniformLocation(prog, 'u_bodyTop');
    uBodyBottom = gl.getUniformLocation(prog, 'u_bodyBottom');
    uRim = gl.getUniformLocation(prog, 'u_rim');
    uContour = gl.getUniformLocation(prog, 'u_contour');
    uEye = gl.getUniformLocation(prog, 'u_eye');
    uIrisGlow = gl.getUniformLocation(prog, 'u_irisGlow');
    uBlushCol = gl.getUniformLocation(prog, 'u_blushCol');
    uSparkCol = gl.getUniformLocation(prog, 'u_sparkCol');

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(BASE_STAGE_SIZE * dpr);
    canvas.height = Math.round(BASE_STAGE_SIZE * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);

    hasGl = true;
    fallbackEl.hidden = true;
    canvas.style.visibility = '';
    return true;
  };

  if (!initGl()) {
    hasGl = false;
    fallbackEl.hidden = false;
    canvas.style.visibility = 'hidden';
  }

  // Runtime state
  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let destroyed = false;
  let visible = false;
  let greetedThisSession = false;
  let rafId = 0;
  let reducedFramePending = true;
  let lastPerf = performance.now();
  let animClockMs = 0;

  let cachedMaxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const refreshScrollBounds = () => {
    cachedMaxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  };

  const getScrollProgress = () => {
    return Math.min(1, Math.max(0, (window.scrollY || document.documentElement.scrollTop) / cachedMaxScroll));
  };

  let targetChoreo = computeScrollChoreography(
    getScrollProgress(),
    window.innerWidth,
    window.innerHeight
  );

  let posSpring: Spring2DState = {
    x: targetChoreo.x,
    y: targetChoreo.y,
    vx: 0,
    vy: 0,
  };
  let sizeSpring: ScalarSpringState = { value: targetChoreo.size, velocity: 0 };
  let popSpring: ScalarSpringState = { value: 1, velocity: 0 };
  let ringSpring: ScalarSpringState = { value: targetChoreo.ringTiltDeg, velocity: 0 };
  let spinSpring: ScalarSpringState = { value: 0, velocity: 0 };
  let earLSpring: ScalarSpringState = { value: 0, velocity: 0 };
  let earRSpring: ScalarSpringState = { value: 0, velocity: 0 };
  let tailSpring: ScalarSpringState = { value: 0, velocity: 0 };

  let currentZone: MascotZone = targetChoreo.zone;
  let currentState: MascotState = targetChoreo.state;
  let baseEmotion: MascotEmotion = targetChoreo.emotion;
  let autonomousMood: MascotEmotion = targetChoreo.emotion;
  let nextMoodChangeMs = 1800;

  const dialogueDeck = createDialogueDeck();
  let overrideEmotion: MascotEmotion | null = null;
  let overrideUntilMs = 0;
  let clickIndex = 0;
  let nextWhisperAtMs = 10_500 + Math.random() * 4_500;
  let bubbleTimer: number | null = null;
  let burstTimer: number | null = null;
  let greetingTimer: number | null = null;

  let currentParams: EmotionParams = getEmotionParams(baseEmotion);
  let winkWeight = baseEmotion === 'wink' ? 1 : 0;
  let floatAmp = 1;
  let lastZone: MascotZone = currentZone;
  let currentManpu: ManpuType = 'none';

  // 3-phase navigation + DOM perch + fling physics
  type NavPhase = 'resting' | 'scouting' | 'traveling';
  let navPhase: NavPhase = 'resting';
  let navPhaseEndsAtMs = 1100;
  let wanderTargetX = targetChoreo.x;
  let wanderTargetY = targetChoreo.y;
  let lastWanderDir: WanderDirection | null = null;
  let spinGoalDeg = 0;
  let isPeekingPhone = false;
  let domAnchorUntilMs = 0;

  // Fling physics & wall bounce
  let isFlinging = false;
  let flingUntilMs = 0;
  let lastWallBounceMs = -1000;
  let dragVelX = 0;
  let dragVelY = 0;
  let lastDragSample = { x: 0, y: 0, t: performance.now() };

  // Kitsunebi trail points
  const trailPoints = trailDots.map(() => ({ x: posSpring.x, y: posSpring.y, alpha: 0 }));
  let lastTrailSpawnMs = 0;
  let trailCursor = 0;

  // Treat drop (mochi)
  let treatActive = false;
  let treatX = posSpring.x;
  let treatY = posSpring.y;

  // External UX states
  let isPlayingMusic = false;
  let isSearching = false;
  let searchHintShown = false;

  // Idle cursor nap
  let lastActivityPerf = performance.now();
  let idleNapping = false;

  // Rapid-poke detector & Hold-to-Charge Aura
  const recentClickTimes: number[] = [];
  let isCharging = false;
  let chargeStartMs = 0;
  let chargeLevel = 0;
  let lastChargeCss = -1;
  let motePhaseSec = 0;

  // Interactive quick tour state
  interface TourStep {
    selector: string;
    message: string;
    emotion: MascotEmotion;
  }
  const TOUR_STEPS: readonly TourStep[] = [
    {
      selector: '#fonctionnalites',
      message: 'Choisis VF ou VOSTFR et ta qualité hors-ligne.',
      emotion: 'wink',
    },
    {
      selector: '#installation',
      message: '3 étapes rapides pour installer l’APK Android.',
      emotion: 'excited',
    },
    {
      selector: '#faq',
      message: 'Une question ? Toutes les réponses sont ici.',
      emotion: 'curious',
    },
  ];
  let activeTourStep: number | null = null;
  let activeTourAction: (() => void) | null = null;
  let tourScrollTimer: number | null = null;
  let tourProgrammaticScrollUntil = 0;
  let targetPulseTimer: number | null = null;

  // Gaze, ear-twitch, hover-petting, drag & blink state
  const look = { x: 0, y: 0.08 };
  const targetLook = { x: 0, y: 0.08 };
  const glance = { x: 0, y: 0.08 };
  let pointerClient = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.4 };
  let pointerAt = -Infinity;
  let nextGlanceMs = 700;
  let nextEarTwitchMs = 1800 + Math.random() * 2000;
  let nextBlinkMs = 1800 + Math.random() * 2000;
  let blinkAtMs = -10_000;
  let hovered = false;
  let hoverStartMs = 0;
  let pettedThisHover = false;

  // Dragging state
  let activePointerId: number | null = null;
  let pointerDownClient = { x: 0, y: 0 };
  let dragOffset = { x: 0, y: 0 };
  let isDragging = false;
  let suppressNextClick = false;

  // Scroll velocity feedback
  let lastScrollY = window.scrollY || 0;
  let lastScrollTime = performance.now();
  let scrollVelocity = 0;

  const triggerSparkBurst = () => {
    if (mqReduce.matches) return;
    sparkBurstEl.classList.remove('is-bursting');
    void sparkBurstEl.offsetWidth;
    sparkBurstEl.classList.add('is-bursting');
    if (burstTimer !== null) window.clearTimeout(burstTimer);
    burstTimer = window.setTimeout(() => {
      sparkBurstEl.classList.remove('is-bursting');
      burstTimer = null;
    }, 620);
  };

  const flickEars = (strength = 1) => {
    earLSpring.velocity -= 125 * strength;
    earRSpring.velocity += 145 * strength;
    tailSpring.velocity += 95 * strength;
  };

  const triggerSpin = (direction: 1 | -1 = 1) => {
    if (mqReduce.matches) return;
    spinGoalDeg += 360 * direction;
    popSpring.velocity += 4.6;
    flickEars(1.3);
    triggerSparkBurst();
  };

  let lastBubbleSide = '';
  let lastBubbleVert = '';
  let lastBubbleMaxW = -1;

  const positionBubble = () => {
    const vw = window.innerWidth;
    const isLeft = posSpring.x > vw * 0.5;
    const side = isLeft ? 'left' : 'right';
    const vert = posSpring.y < 140 ? 'bottom' : 'top';
    const avail = isLeft ? posSpring.x - 66 : vw - posSpring.x - 66;
    const maxW = Math.max(155, Math.min(268, Math.floor(avail)));

    if (side !== lastBubbleSide) {
      lastBubbleSide = side;
      bubbleEl.dataset.side = side;
    }
    if (vert !== lastBubbleVert) {
      lastBubbleVert = vert;
      bubbleEl.dataset.vertical = vert;
    }
    if (maxW !== lastBubbleMaxW) {
      lastBubbleMaxW = maxW;
      bubbleEl.style.maxWidth = `${maxW}px`;
    }
  };

  const hideBubbleImmediate = () => {
    if (bubbleTimer !== null) {
      window.clearTimeout(bubbleTimer);
      bubbleTimer = null;
    }
    activeTourAction = null;
    tourBtn.hidden = true;
    bubbleEl.classList.remove('is-visible');
    bubbleEl.hidden = true;
  };

  const showBubble = (
    text: string,
    ms = 2500,
    actionOpt?: { label: string; onClick: () => void }
  ) => {
    if (bubbleTimer !== null) {
      window.clearTimeout(bubbleTimer);
      bubbleTimer = null;
    }
    nextWhisperAtMs = Math.max(nextWhisperAtMs, animClockMs + 16_000);
    bubbleTextEl.textContent = text;
    if (actionOpt) {
      tourBtn.textContent = actionOpt.label;
      tourBtn.hidden = false;
      activeTourAction = actionOpt.onClick;
    } else {
      tourBtn.hidden = true;
      activeTourAction = null;
    }
    bubbleEl.hidden = false;
    positionBubble();
    requestAnimationFrame(() => bubbleEl.classList.add('is-visible'));
    bubbleTimer = window.setTimeout(() => {
      bubbleEl.classList.remove('is-visible');
      bubbleTimer = window.setTimeout(() => {
        bubbleEl.hidden = true;
        tourBtn.hidden = true;
        activeTourAction = null;
      }, 220);
    }, ms);
  };

  const pulseSectionTarget = (targetEl: HTMLElement) => {
    if (mqReduce.matches) return;
    if (targetPulseTimer !== null) {
      window.clearTimeout(targetPulseTimer);
      targetPulseTimer = null;
    }
    targetEl.classList.remove('is-target-pulsed');
    void targetEl.offsetWidth;
    targetEl.classList.add('is-target-pulsed');
    targetPulseTimer = window.setTimeout(() => {
      targetEl.classList.remove('is-target-pulsed');
      targetPulseTimer = null;
    }, 1150);
  };

  const cancelTour = (silent = true) => {
    if (tourScrollTimer !== null) {
      window.clearTimeout(tourScrollTimer);
      tourScrollTimer = null;
    }
    if (activeTourStep === null) return;
    activeTourStep = null;
    if (!silent) {
      triggerSparkBurst();
      playKitsuneChime('click');
      overrideEmotion = 'happy';
      overrideUntilMs = performance.now() + 2000;
      showBubble('Bonne exploration sur NoVaY !', 2200);
    } else {
      hideBubbleImmediate();
    }
  };

  const runTourStep = (stepIndex: number) => {
    if (stepIndex >= TOUR_STEPS.length) {
      cancelTour(false);
      return;
    }
    const step = TOUR_STEPS[stepIndex]!;
    activeTourStep = stepIndex;
    const targetEl = document.querySelector<HTMLElement>(step.selector);
    if (!targetEl) {
      cancelTour(true);
      return;
    }

    wakeFromIdleNap(false);
    tourProgrammaticScrollUntil = performance.now() + 1000;
    targetEl.scrollIntoView({
      behavior: mqReduce.matches ? 'auto' : 'smooth',
      block: 'center',
    });

    if (tourScrollTimer !== null) window.clearTimeout(tourScrollTimer);
    tourScrollTimer = window.setTimeout(() => {
      tourScrollTimer = null;
      if (destroyed || activeTourStep !== stepIndex) return;

      const rect = targetEl.getBoundingClientRect();
      if (!mqReduce.matches && !isDragging && !treatActive && rect.width > 0) {
        const perch = computeDomPerchTarget(
          rect,
          stepIndex % 2 === 0 ? 'right-side' : 'left-side',
          window.innerWidth,
          window.innerHeight,
          sizeSpring.value
        );
        isFlinging = false;
        isPeekingPhone = false;
        wanderTargetX = perch.x;
        wanderTargetY = perch.y;
        navPhase = 'traveling';
        navPhaseEndsAtMs = animClockMs + 1800;
        domAnchorUntilMs = performance.now() + 6500;
      }

      pulseSectionTarget(targetEl);
      overrideEmotion = step.emotion;
      overrideUntilMs = performance.now() + 5500;
      popSpring.velocity += 3.2;
      flickEars(0.95);
      triggerSparkBurst();
      playKitsuneChime('click');
      const isLast = stepIndex === TOUR_STEPS.length - 1;
      showBubble(step.message, 8000, {
        label: isLast ? 'Terminé ✓' : 'Suivant →',
        onClick: () => runTourStep(stepIndex + 1),
      });
    }, mqReduce.matches ? 20 : 360);
  };

  const perchOnPhoneCorner = (emotion: MascotEmotion, durationMs = 2600) => {
    if (mqReduce.matches || isDragging || treatActive) return;
    if (window.innerWidth < 1024) return;
    const phoneEl = document.getElementById('interactive-phone');
    if (!phoneEl) return;
    const rect = phoneEl.getBoundingClientRect();
    if (rect.width === 0 || rect.bottom < 80 || rect.top > window.innerHeight - 60) {
      return;
    }
    const perch = computeDomPerchTarget(
      rect,
      'top-corner',
      window.innerWidth,
      window.innerHeight,
      sizeSpring.value
    );
    isFlinging = false;
    isPeekingPhone = true;
    wanderTargetX = perch.x;
    wanderTargetY = perch.y;
    navPhase = 'traveling';
    navPhaseEndsAtMs = animClockMs + 1600;
    domAnchorUntilMs = performance.now() + durationMs;
    if (!overrideEmotion) {
      autonomousMood = emotion;
    }
  };

  const wakeFromIdleNap = (announceWake = true) => {
    lastActivityPerf = performance.now();
    if (!idleNapping) return;
    idleNapping = false;
    overrideEmotion = 'surprised';
    overrideUntilMs = performance.now() + 1700;
    popSpring.velocity += 4.2;
    flickEars(1.2);
    playKitsuneChime('wake');
    if (announceWake && visible && bubbleEl.hidden) {
      showBubble(dialogueDeck.action('nap-wake'), 2200);
    }
  };

  const spawnTreat = () => {
    if (mqReduce.matches) return;
    wakeFromIdleNap(false);
    isFlinging = false;
    isPeekingPhone = false;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const dirX = posSpring.x > vw * 0.5 ? -1 : 1;
    const dirY = posSpring.y > vh * 0.55 ? -1 : 1;
    treatX = Math.min(vw - 44, Math.max(44, posSpring.x + dirX * (95 + Math.random() * 55)));
    treatY = Math.min(vh - 44, Math.max(88, posSpring.y + dirY * (45 + Math.random() * 55)));
    treatActive = true;
    treatEl.hidden = false;
    treatEl.style.transform = `translate3d(${treatX.toFixed(1)}px, ${treatY.toFixed(1)}px, 0)`;

    wanderTargetX = treatX;
    wanderTargetY = treatY;
    navPhase = 'scouting';
    navPhaseEndsAtMs = animClockMs + 240;
    overrideEmotion = 'starry';
    overrideUntilMs = performance.now() + 2600;
    flickEars(1.0);
  };

  const startScoutingNextTarget = (emotion: MascotEmotion) => {
    // Occasionally perch on top corner of the interactive phone mockup when visible
    const phoneEl = document.getElementById('interactive-phone');
    if (
      phoneEl &&
      window.innerWidth >= 1024 &&
      emotion !== 'sleepy' &&
      !isPeekingPhone &&
      Math.random() < 0.28
    ) {
      const rect = phoneEl.getBoundingClientRect();
      if (rect.top > 60 && rect.bottom < window.innerHeight + 120) {
        const perch = computeDomPerchTarget(
          rect,
          'top-corner',
          window.innerWidth,
          window.innerHeight,
          sizeSpring.value
        );
        wanderTargetX = perch.x;
        wanderTargetY = perch.y;
        isPeekingPhone = true;
        navPhase = 'scouting';
        navPhaseEndsAtMs = animClockMs + 280;
        if (!overrideEmotion) autonomousMood = 'curious';
        flickEars(0.7);
        return;
      }
    }

    isPeekingPhone = false;
    const next = computeNextWanderTarget(
      posSpring.x,
      posSpring.y,
      window.innerWidth,
      window.innerHeight,
      sizeSpring.value,
      emotion,
      lastWanderDir
    );
    wanderTargetX = next.x;
    wanderTargetY = next.y;
    lastWanderDir = next.direction;

    navPhase = 'scouting';
    navPhaseEndsAtMs = animClockMs + (emotion === 'sleepy' ? 420 : 300);

    if (!overrideEmotion && emotion !== 'sleepy') {
      autonomousMood = Math.random() < 0.65 ? 'curious' : 'focused';
    }

    if (next.direction.includes('left')) {
      earLSpring.velocity -= 95;
    } else if (next.direction.includes('right')) {
      earRSpring.velocity += 95;
    } else {
      flickEars(0.55);
    }
  };

  const computeDestinationLook = (): { x: number; y: number } => {
    const dx = wanderTargetX - posSpring.x;
    const dy = posSpring.y - wanderTargetY;
    const dist = Math.hypot(dx, dy);
    if (dist < 10) {
      return clampLookVector(posSpring.vx, -posSpring.vy, 160);
    }
    return clampLookVector(dx, dy, Math.max(95, dist * 0.55));
  };

  const updateLookFromPointer = () => {
    const dx = pointerClient.x - posSpring.x;
    const dy = posSpring.y - pointerClient.y;
    const trackRadius = Math.max(180, Math.min(window.innerWidth, window.innerHeight) * 0.36);
    const clamped = clampLookVector(dx, dy, trackRadius);
    targetLook.x = clamped.x;
    targetLook.y = clamped.y;
  };

  let lastDomZone: MascotZone | '' = '';
  let lastDomState: MascotState | '' = '';
  let lastDomEmotion: MascotEmotion | '' = '';
  let lastDomFlagsMask = -1;

  const syncDomAttributes = (activeEmotion: MascotEmotion) => {
    if (currentZone !== lastDomZone) {
      lastDomZone = currentZone;
      hostEl.dataset.zone = currentZone;
    }
    if (currentState !== lastDomState) {
      lastDomState = currentState;
      hostEl.dataset.state = currentState;
    }
    if (activeEmotion !== lastDomEmotion) {
      lastDomEmotion = activeEmotion;
      hostEl.dataset.emotion = activeEmotion;
    }

    const isExcited =
      activeEmotion === 'excited' ||
      activeEmotion === 'happy' ||
      activeEmotion === 'starry' ||
      activeEmotion === 'love';
    const isSleepy = activeEmotion === 'sleepy';
    const isDizzy = activeEmotion === 'dizzy';
    const isChargingMask = chargeLevel > 0.08 && !isDragging;
    const flagsMask =
      (isExcited ? 1 : 0) |
      (isSleepy ? 2 : 0) |
      (isDizzy ? 4 : 0) |
      (hovered ? 8 : 0) |
      (isDragging ? 16 : 0) |
      (isPeekingPhone ? 32 : 0) |
      (isChargingMask ? 64 : 0);

    if (flagsMask !== lastDomFlagsMask) {
      lastDomFlagsMask = flagsMask;
      hostEl.classList.toggle('is-excited', isExcited);
      hostEl.classList.toggle('is-sleepy', isSleepy);
      hostEl.classList.toggle('is-dizzy', isDizzy);
      hostEl.classList.toggle('is-hovered', hovered);
      hostEl.classList.toggle('is-dragging', isDragging);
      hostEl.classList.toggle('is-peeking', isPeekingPhone);
      hostEl.classList.toggle('is-charging', isChargingMask);
    }

    const nextManpu = resolveManpuForEmotion(activeEmotion, {
      scouting: navPhase === 'scouting' && !hovered && !isDragging,
      playingMusic: isPlayingMusic,
      searching: isSearching,
    });
    if (nextManpu !== currentManpu) {
      currentManpu = nextManpu;
      manpuEl.dataset.manpu = nextManpu;
      manpuEl.innerHTML = MANPU_MARKUP[nextManpu];
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    const movedDist = Math.hypot(e.clientX - pointerClient.x, e.clientY - pointerClient.y);
    pointerClient = { x: e.clientX, y: e.clientY };
    pointerAt = performance.now();
    if (movedDist > 12) {
      wakeFromIdleNap(true);
    } else {
      lastActivityPerf = pointerAt;
    }

    if (activePointerId === e.pointerId) {
      const distMoved = Math.hypot(
        e.clientX - pointerDownClient.x,
        e.clientY - pointerDownClient.y
      );
      if (!isDragging && distMoved >= 6) {
        isDragging = true;
        isCharging = false;
        chargeStartMs = 0;
        isFlinging = false;
        isPeekingPhone = false;
        suppressNextClick = true;
        navPhase = 'resting';
        lastDragSample = { x: e.clientX, y: e.clientY, t: pointerAt };
        dragVelX = 0;
        dragVelY = 0;
        coreBtn.setPointerCapture?.(e.pointerId);
        overrideEmotion = 'surprised';
        overrideUntilMs = pointerAt + 900;
        flickEars(1.1);
      }
      if (isDragging) {
        const dtSample = Math.max(8, pointerAt - lastDragSample.t) / 1000;
        const vxInst = (e.clientX - lastDragSample.x) / dtSample;
        const vyInst = (e.clientY - lastDragSample.y) / dtSample;
        dragVelX = dragVelX * 0.45 + Math.max(-1600, Math.min(1600, vxInst)) * 0.55;
        dragVelY = dragVelY * 0.45 + Math.max(-1600, Math.min(1600, vyInst)) * 0.55;
        lastDragSample = { x: e.clientX, y: e.clientY, t: pointerAt };

        const half = sizeSpring.value * 0.5;
        wanderTargetX = Math.min(
          window.innerWidth - half - 12,
          Math.max(half + 12, e.clientX + dragOffset.x)
        );
        wanderTargetY = Math.min(
          window.innerHeight - half - 12,
          Math.max(half + 64, e.clientY + dragOffset.y)
        );
        overrideEmotion = 'surprised';
        overrideUntilMs = pointerAt + 350;
      }
    }

    updateLookFromPointer();
  };

  const onPointerUpOrCancel = (e: PointerEvent) => {
    if (activePointerId !== e.pointerId) return;
    const wasDragging = isDragging;
    const releasedCharge = chargeLevel;
    activePointerId = null;
    isDragging = false;
    isCharging = false;
    chargeStartMs = 0;
    if (coreBtn.hasPointerCapture?.(e.pointerId)) {
      coreBtn.releasePointerCapture?.(e.pointerId);
    }

    if (wasDragging) {
      const flingSpeed = Math.hypot(dragVelX, dragVelY);
      if (flingSpeed > 260 && !mqReduce.matches) {
        isFlinging = true;
        flingUntilMs = performance.now() + 1650;
        posSpring.vx = dragVelX * 0.72;
        posSpring.vy = dragVelY * 0.72;
        overrideEmotion = 'excited';
        overrideUntilMs = performance.now() + 1500;
      } else {
        popSpring.velocity += 3.8;
        flickEars(1.1);
        triggerSparkBurst();
        overrideEmotion = 'happy';
        overrideUntilMs = performance.now() + 1800;
        showBubble(dialogueDeck.action('drag-release'), 2200);
        navPhase = 'resting';
        navPhaseEndsAtMs = animClockMs + 1800;
      }
    } else if (releasedCharge >= 0.72 && !mqReduce.matches) {
      suppressNextClick = true;
      const now = performance.now();
      spinGoalDeg += 720 * (Math.random() < 0.5 ? 1 : -1);
      popSpring.velocity += 7.2;
      flickEars(1.5);
      triggerSparkBurst();
      playKitsuneChime('spin');
      overrideEmotion = 'starry';
      overrideUntilMs = now + 2600;
      showBubble('Énergie Kitsune au max ✦', 2400);
      syncDomAttributes('starry');
    }
  };

  const onScroll = () => {
    wakeFromIdleNap(true);
    const now = performance.now();
    if (activeTourStep !== null && now > tourProgrammaticScrollUntil) {
      cancelTour(true);
    }
    const sy = window.scrollY || document.documentElement.scrollTop;
    const dt = Math.max(8, now - lastScrollTime);
    const rawVel = ((sy - lastScrollY) / dt) * 16;
    scrollVelocity = scrollVelocity * 0.55 + Math.max(-36, Math.min(36, rawVel)) * 0.45;
    lastScrollY = sy;
    lastScrollTime = now;

    if (Math.abs(rawVel) > 28 && !overrideEmotion) {
      overrideEmotion = 'surprised';
      overrideUntilMs = now + 520;
      flickEars(0.8);
    }

    targetChoreo = computeScrollChoreography(
      getScrollProgress(),
      window.innerWidth,
      window.innerHeight
    );
    const prevZone = lastZone;
    currentZone = targetChoreo.zone;
    currentState = targetChoreo.state;
    baseEmotion = targetChoreo.emotion;
    if (currentZone !== prevZone) {
      lastZone = currentZone;
      isPeekingPhone = false;
      if (!isDragging && !treatActive && now > domAnchorUntilMs) {
        isFlinging = false;
        wanderTargetX = targetChoreo.x;
        wanderTargetY = targetChoreo.y;
        navPhase = 'traveling';
        navPhaseEndsAtMs = animClockMs + 1500;
      }
      if (currentZone === 'features') {
        overrideEmotion = 'wink';
        overrideUntilMs = now + 950;
        flickEars(0.7);
      } else if (currentZone === 'install') {
        overrideEmotion = 'excited';
        overrideUntilMs = now + 950;
        flickEars(0.9);
      } else if (currentZone === 'ocean') {
        autonomousMood = 'sleepy';
      }
    }
    if (mqReduce.matches) {
      requestStaticRender();
    }
  };

  const onResize = () => {
    refreshScrollBounds();
    targetChoreo = computeScrollChoreography(
      getScrollProgress(),
      window.innerWidth,
      window.innerHeight
    );
    const half = sizeSpring.value * 0.5;
    const minX = half + 16;
    const maxX = Math.max(minX + 8, window.innerWidth - half - 16);
    const minY = half + 76;
    const maxY = Math.max(minY + 8, window.innerHeight - half - 16);
    wanderTargetX = Math.min(maxX, Math.max(minX, wanderTargetX));
    wanderTargetY = Math.min(maxY, Math.max(minY, wanderTargetY));
    posSpring.x = Math.min(maxX, Math.max(minX, posSpring.x));
    posSpring.y = Math.min(maxY, Math.max(minY, posSpring.y));

    if (hasGl && gl && !contextLost) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(BASE_STAGE_SIZE * dpr);
      if (canvas.width !== w) {
        canvas.width = w;
        canvas.height = w;
        gl.viewport(0, 0, w, w);
      }
    }
    if (mqReduce.matches) {
      requestStaticRender();
    }
  };

  const onCorePointerDown = (e: PointerEvent) => {
    wakeFromIdleNap(false);
    if (e.button === 2) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    activePointerId = e.pointerId;
    pointerDownClient = { x: e.clientX, y: e.clientY };
    dragOffset = { x: posSpring.x - e.clientX, y: posSpring.y - e.clientY };
    if (!mqReduce.matches) {
      isCharging = true;
      chargeStartMs = performance.now();
    }
  };

  const onCoreEnter = () => {
    wakeFromIdleNap(true);
    hovered = true;
    hoverStartMs = performance.now();
    pettedThisHover = false;
    popSpring.velocity += 2.6;
    flickEars(0.65);
  };

  const onCoreLeave = () => {
    hovered = false;
    pettedThisHover = false;
  };

  const onCoreClick = (e: MouseEvent) => {
    if (suppressNextClick) {
      suppressNextClick = false;
      return;
    }
    if (e.shiftKey) {
      spawnTreat();
      return;
    }

    const now = performance.now();
    recentClickTimes.push(now);
    while (recentClickTimes.length > 0 && now - recentClickTimes[0]! > 2200) {
      recentClickTimes.shift();
    }

    if (recentClickTimes.length >= 5) {
      recentClickTimes.length = 0;
      overrideEmotion = 'dizzy';
      overrideUntilMs = now + 3200;
      spinGoalDeg += 180;
      popSpring.velocity += 5.0;
      flickEars(1.4);
      triggerSparkBurst();
      playKitsuneChime('dizzy');
      showBubble(dialogueDeck.action('rapid-poke'), 2600);
      syncDomAttributes('dizzy');
      return;
    }

    popSpring.velocity += 5.2;
    flickEars(1.25);
    triggerSparkBurst();
    playKitsuneChime('click');
    const useSectionLine = clickIndex % 2 === 1;
    let nextEmotion = CLICK_EMOTION_CYCLE[clickIndex % CLICK_EMOTION_CYCLE.length]!;
    let msg: string;
    if (useSectionLine) {
      const sectionEntry = dialogueDeck.section(currentZone);
      nextEmotion = sectionEntry.emotion;
      msg = sectionEntry.message;
    } else {
      msg = dialogueDeck.reaction(nextEmotion, currentZone);
    }
    clickIndex += 1;
    overrideEmotion = nextEmotion;
    overrideUntilMs = now + 2800;
    showBubble(msg, 2600);
    syncDomAttributes(nextEmotion);
  };

  const onCoreDblClick = () => {
    triggerSpin(Math.random() < 0.5 ? 1 : -1);
    playKitsuneChime('spin');
    overrideEmotion = 'starry';
    overrideUntilMs = performance.now() + 2600;
    showBubble(dialogueDeck.action('double-click'), 2500);
    syncDomAttributes('starry');
  };

  const onCoreContextMenu = (e: MouseEvent) => {
    e.preventDefault();
    spawnTreat();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    wakeFromIdleNap(false);
    const isAltM = e.altKey && e.key.toLowerCase() === 'm';
    const isFocusedM =
      !e.altKey &&
      !e.ctrlKey &&
      !e.metaKey &&
      e.key.toLowerCase() === 'm' &&
      document.activeElement === coreBtn;

    if (isAltM || isFocusedM) {
      soundEnabled = !soundEnabled;
      if (soundEnabled) playKitsuneChime('click');
      showBubble(soundEnabled ? 'Son Kitsune activé ♪' : 'Son Kitsune coupé', 1800);
    }
  };

  const onContextLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
    hasGl = false;
    canvas.style.visibility = 'hidden';
    fallbackEl.hidden = false;
  };

  const onContextRestored = () => {
    contextLost = false;
    initGl();
    requestStaticRender();
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      lastPerf = performance.now();
      scheduleFrame();
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const onReduceChange = () => {
    if (mqReduce.matches) {
      requestStaticRender();
    } else {
      lastPerf = performance.now();
      scheduleFrame();
    }
  };

  const onTourBtnClick = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const fn = activeTourAction;
    if (fn) fn();
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerUpOrCancel, { passive: true });
  window.addEventListener('pointercancel', onPointerUpOrCancel, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('keydown', onKeyDown);
  document.addEventListener('visibilitychange', onVisibilityChange);
  mqReduce.addEventListener?.('change', onReduceChange);
  coreBtn.addEventListener('pointerdown', onCorePointerDown);
  coreBtn.addEventListener('pointerenter', onCoreEnter);
  coreBtn.addEventListener('pointerleave', onCoreLeave);
  coreBtn.addEventListener('click', onCoreClick);
  coreBtn.addEventListener('dblclick', onCoreDblClick);
  coreBtn.addEventListener('contextmenu', onCoreContextMenu);
  tourBtn.addEventListener('click', onTourBtnClick);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  function scheduleFrame(): void {
    if (destroyed || rafId !== 0) return;
    if (document.visibilityState === 'hidden') return;
    if (!visible && !reducedFramePending) return;
    if (mqReduce.matches && !reducedFramePending) return;
    rafId = requestAnimationFrame(renderFrame);
  }

  function requestStaticRender(): void {
    reducedFramePending = true;
    scheduleFrame();
  }

  const renderFrame = (now: number) => {
    rafId = 0;
    if (destroyed) return;

    const dtMs = Math.min(50, Math.max(1, now - lastPerf));
    const dtSec = dtMs / 1000;
    lastPerf = now;

    if (document.visibilityState === 'hidden') return;

    const reduced = mqReduce.matches;
    reducedFramePending = false;
    if (!reduced) {
      animClockMs += dtMs;
    }

    scrollVelocity *= Math.pow(0.86, dtMs / 16.67);

    if (overrideEmotion && now > overrideUntilMs) {
      overrideEmotion = null;
    }

    // Idle nap detector
    if (
      !reduced &&
      !idleNapping &&
      !hovered &&
      !isDragging &&
      !isFlinging &&
      !treatActive &&
      !isPlayingMusic &&
      now - lastActivityPerf > IDLE_NAP_MS
    ) {
      idleNapping = true;
      isPeekingPhone = false;
    }

    // Autonomous mood cycle
    if (!reduced && !hovered && !isDragging && !idleNapping && animClockMs >= nextMoodChangeMs) {
      autonomousMood = pickAutonomousEmotion(currentZone, autonomousMood);
      nextMoodChangeMs =
        animClockMs + (currentZone === 'ocean' ? 2800 : 1700) + Math.random() * 1900;
    }

    // Hold-to-charge Kitsune aura update
    if (!reduced && isCharging && !isDragging) {
      const heldMs = now - chargeStartMs;
      chargeLevel = heldMs > 120 ? Math.min(1, (heldMs - 120) / 760) : 0;
    } else {
      chargeLevel = reduced ? 0 : Math.max(0, chargeLevel - dtSec * 4.5);
    }
    if (Math.abs(chargeLevel - lastChargeCss) > 0.015 || (chargeLevel === 0 && lastChargeCss !== 0)) {
      lastChargeCss = chargeLevel;
      hostEl.style.setProperty('--mascot-charge', chargeLevel.toFixed(3));
    }

    // Affectionate petting feedback -> love heart eyes + bond increment
    const hoverDuration = hovered ? now - hoverStartMs : 0;
    const pettingLove = hovered && hoverDuration > 1100 && !isCharging;
    if (hovered && !isDragging && !isCharging && !pettedThisHover && hoverDuration > 1450) {
      pettedThisHover = true;
      bond.pets += 1;
      writeBondState(bond);
      popSpring.velocity += 3.0;
      flickEars(0.85);
      triggerSparkBurst();
      if (bubbleEl.hidden) {
        showBubble(dialogueDeck.action('petting'), 2200);
      }
    }

    const activeEmotion: MascotEmotion = overrideEmotion
      ? overrideEmotion
      : chargeLevel > 0.55
      ? 'starry'
      : chargeLevel > 0.16
      ? 'excited'
      : idleNapping
      ? 'sleepy'
      : pettingLove
      ? 'love'
      : hovered && baseEmotion !== 'excited'
      ? 'happy'
      : currentZone === 'ocean' && navPhase === 'resting'
      ? 'sleepy'
      : autonomousMood;

    syncDomAttributes(activeEmotion);

    // Gentle spontaneous idle whisper while resting calmly on desktop/mobile
    if (
      !reduced &&
      visible &&
      !hovered &&
      !isDragging &&
      !isFlinging &&
      !treatActive &&
      !idleNapping &&
      !isSearching &&
      !overrideEmotion &&
      navPhase === 'resting' &&
      bubbleEl.hidden &&
      animClockMs >= nextWhisperAtMs
    ) {
      const whisper = dialogueDeck.whisper({
        zone: currentZone,
        isPeekingPhone,
        hour: new Date().getHours(),
        activeEmotion,
      });
      overrideEmotion = whisper.emotion;
      overrideUntilMs = now + 1800;
      flickEars(0.45);
      showBubble(whisper.message, 2800);
      nextWhisperAtMs = animClockMs + 17_500 + Math.random() * 9_500;
    }

    // Check Treat arrival & eating
    if (treatActive && !reduced) {
      wanderTargetX = treatX;
      wanderTargetY = treatY;
      if (navPhase === 'resting') {
        navPhase = 'traveling';
        navPhaseEndsAtMs = animClockMs + 2600;
      }
      const distTreat = Math.hypot(treatX - posSpring.x, treatY - posSpring.y);
      if (distTreat < 26) {
        treatActive = false;
        treatEl.hidden = true;
        bond.treats += 1;
        writeBondState(bond);
        popSpring.velocity += 5.4;
        flickEars(1.3);
        triggerSparkBurst();
        playKitsuneChime('treat');
        overrideEmotion = 'love';
        overrideUntilMs = now + 2800;
        showBubble(dialogueDeck.action('treat-eat'), 2500);
        navPhase = 'resting';
        navPhaseEndsAtMs = animClockMs + 1800;
      }
    }

    // Fling physics with elastic wall bounces
    if (isFlinging && !reduced) {
      const half = sizeSpring.value * 0.5;
      const minX = half + 12;
      const maxX = Math.max(minX + 8, window.innerWidth - half - 12);
      const minY = half + 70;
      const maxY = Math.max(minY + 8, window.innerHeight - half - 14);
      const res = stepFlingPhysics(posSpring, minX, maxX, minY, maxY, dtSec);
      posSpring = res.spring;

      if ((res.bouncedX || res.bouncedY) && now - lastWallBounceMs > 260) {
        lastWallBounceMs = now;
        popSpring.velocity -= Math.min(4.2, Math.max(2.0, res.impactSpeed * 0.008));
        flickEars(1.2);
        triggerSparkBurst();
        playKitsuneChime('bounce');
        if (res.impactSpeed > 260) {
          overrideEmotion = 'surprised';
          overrideUntilMs = now + 1100;
          showBubble(dialogueDeck.action('wall-bounce'), 1900);
        }
      }

      if (Math.hypot(posSpring.vx, posSpring.vy) < 48 || now > flingUntilMs) {
        isFlinging = false;
        wanderTargetX = posSpring.x;
        wanderTargetY = posSpring.y;
        navPhase = 'resting';
        navPhaseEndsAtMs = animClockMs + 1300;
      }
    }

    // 3-Stage Purposeful Navigation State Machine
    if (!reduced && !hovered && !isDragging && !isFlinging && !treatActive && !idleNapping) {
      const distToTarget = Math.hypot(
        wanderTargetX - posSpring.x,
        wanderTargetY - posSpring.y
      );

      if (now < domAnchorUntilMs) {
        if (distToTarget < 14) {
          navPhase = 'resting';
        } else if (navPhase === 'resting') {
          navPhase = 'traveling';
          navPhaseEndsAtMs = animClockMs + 2200;
        }
      } else if (navPhase === 'resting' && animClockMs >= navPhaseEndsAtMs) {
        startScoutingNextTarget(activeEmotion);
      } else if (navPhase === 'scouting' && animClockMs >= navPhaseEndsAtMs) {
        navPhase = 'traveling';
        navPhaseEndsAtMs = animClockMs + 2800;
        popSpring.velocity += 2.4;
      } else if (
        navPhase === 'traveling' &&
        (distToTarget < 16 || animClockMs >= navPhaseEndsAtMs)
      ) {
        navPhase = 'resting';
        navPhaseEndsAtMs =
          animClockMs +
          (activeEmotion === 'sleepy' ? 2100 : isPeekingPhone ? 2400 : 1050) +
          Math.random() * 1350;
        popSpring.velocity += 2.0;
        if (!overrideEmotion) {
          autonomousMood = pickAutonomousEmotion(currentZone, autonomousMood);
        }
      }
    }

    // Spring Physics
    if (reduced) {
      posSpring = { x: targetChoreo.x, y: targetChoreo.y, vx: 0, vy: 0 };
      sizeSpring = { value: targetChoreo.size, velocity: 0 };
      popSpring = { value: 1, velocity: 0 };
      ringSpring = { value: targetChoreo.ringTiltDeg, velocity: 0 };
      spinSpring = { value: 0, velocity: 0 };
      earLSpring = { value: 0, velocity: 0 };
      earRSpring = { value: 0, velocity: 0 };
      tailSpring = { value: 0, velocity: 0 };
    } else {
      if (!isFlinging) {
        const posTargetX = navPhase === 'scouting' && !isDragging ? posSpring.x : wanderTargetX;
        const posTargetY = navPhase === 'scouting' && !isDragging ? posSpring.y : wanderTargetY;
        const moveStiffness = isDragging ? 260 : treatActive ? 74 : navPhase === 'traveling' ? 54 : 36;
        const moveDamping = isDragging ? 24 : treatActive ? 12 : navPhase === 'traveling' ? 11.2 : 10;

        posSpring = stepSpring2D(
          posSpring,
          posTargetX,
          posTargetY,
          moveStiffness,
          moveDamping,
          dtSec
        );
      }

      sizeSpring = stepScalarSpring(sizeSpring, targetChoreo.size, 95, 14, dtSec);
      const popTarget = isDragging
        ? 1.12
        : chargeLevel > 0.12
        ? 1.0 - chargeLevel * 0.14
        : navPhase === 'scouting'
        ? 0.94
        : hovered
        ? 1.08
        : 1.0;
      popSpring = stepScalarSpring(popSpring, popTarget, 220, 14, dtSec);
      ringSpring = stepScalarSpring(
        ringSpring,
        targetChoreo.ringTiltDeg + scrollVelocity * 0.65 + posSpring.vx * 0.06,
        90,
        12,
        dtSec
      );
      spinSpring = stepScalarSpring(spinSpring, spinGoalDeg, 110, 13, dtSec);

      if (animClockMs >= nextEarTwitchMs) {
        if (Math.random() < 0.5) {
          earLSpring.velocity -= 115;
        } else {
          earRSpring.velocity += 115;
        }
        nextEarTwitchMs = animClockMs + 2100 + Math.random() * 2600;
      }

      const velEarDrag = Math.max(-13, Math.min(13, -posSpring.vx * 0.036));
      const earGoalL =
        (activeEmotion === 'wink' || activeEmotion === 'curious'
          ? -9
          : activeEmotion === 'sleepy' || activeEmotion === 'dizzy'
          ? -11
          : 0) + velEarDrag;
      const earGoalR = (activeEmotion === 'sleepy' || activeEmotion === 'dizzy' ? 11 : 0) + velEarDrag;
      earLSpring = stepScalarSpring(earLSpring, earGoalL, 260, 12, dtSec);
      earRSpring = stepScalarSpring(earRSpring, earGoalR, 260, 12, dtSec);

      // Swaying Kitsune tail spring
      const wagSpeed =
        activeEmotion === 'excited' || activeEmotion === 'love' || treatActive
          ? 9.2
          : activeEmotion === 'happy' || isPlayingMusic
          ? 6.4
          : activeEmotion === 'sleepy'
          ? 1.4
          : 3.1;
      const wagAmp =
        activeEmotion === 'excited' || activeEmotion === 'love' || treatActive
          ? 18
          : activeEmotion === 'happy'
          ? 13
          : activeEmotion === 'sleepy'
          ? 3.5
          : 7.5;
      const tailVelLag = Math.max(-22, Math.min(22, -posSpring.vx * 0.055 + posSpring.vy * 0.025));
      const tailTarget = Math.sin((animClockMs / 1000) * wagSpeed) * wagAmp + tailVelLag;
      tailSpring = stepScalarSpring(tailSpring, tailTarget, 175, 11, dtSec);
    }

    // Eye Gaze Priority
    const pointerDist = Math.hypot(
      pointerClient.x - posSpring.x,
      pointerClient.y - posSpring.y
    );
    const pointerNearbyActive =
      hovered ||
      (!isDragging &&
        now - pointerAt < POINTER_ATTENTION_MS &&
        pointerDist < POINTER_ATTENTION_RADIUS_PX);

    let lookGoal: { x: number; y: number };
    let lookSpeed = 7.5;

    if (reduced) {
      lookGoal = { x: 0, y: 0.08 };
      lookSpeed = 12;
    } else if (treatActive) {
      lookGoal = computeDestinationLook();
      lookSpeed = 15;
    } else if (navPhase === 'scouting' || (navPhase === 'traveling' && !hovered)) {
      lookGoal = computeDestinationLook();
      lookSpeed = 13.5;
    } else if (pointerNearbyActive && !isDragging) {
      updateLookFromPointer();
      lookGoal = targetLook;
      lookSpeed = 10.5;
    } else {
      if (animClockMs >= nextGlanceMs) {
        const centerChance = Math.random() < 0.22;
        glance.x = centerChance ? 0 : (Math.random() * 2 - 1) * 0.85;
        glance.y = centerChance ? 0.05 : (Math.random() * 2 - 1) * 0.58;
        nextGlanceMs = animClockMs + 850 + Math.random() * 1450;
      }
      lookGoal = glance;
      lookSpeed = 8.5;
    }

    const lookEase = reduced ? 1 : Math.min(1, dtSec * lookSpeed);
    look.x += (lookGoal.x - look.x) * lookEase;
    look.y += (lookGoal.y - look.y) * lookEase;

    // Blink scheduler
    if (!reduced && animClockMs >= nextBlinkMs) {
      blinkAtMs = animClockMs;
      nextBlinkMs = animClockMs + 2200 + Math.random() * 3000;
    }
    const bt = (animClockMs - blinkAtMs) / 1000;
    let blink = 0;
    if (
      !reduced &&
      activeEmotion !== 'sleepy' &&
      activeEmotion !== 'happy' &&
      activeEmotion !== 'dizzy'
    ) {
      if (bt >= 0 && bt < 0.055) blink = bt / 0.055;
      else if (bt >= 0.055 && bt < 0.1) blink = 1;
      else if (bt >= 0.1 && bt < 0.18) blink = 1 - (bt - 0.1) / 0.08;
    }

    // Smoothly interpolate all expressive shader parameters
    const targetParams = getEmotionParams(activeEmotion);
    const paramEase = reduced ? 1 : Math.min(1, dtSec * 8.5);
    currentParams = blendEmotionParams(currentParams, targetParams, paramEase);

    const targetWink = activeEmotion === 'wink' ? 1 : 0;
    winkWeight += (targetWink - winkWeight) * (reduced ? 1 : Math.min(1, dtSec * 10));

    // Levitation + playback music bob + velocity-driven squash/stretch & banking lean
    const timeSec = animClockMs / 1000;
    const targetFloatAmp = isDragging ? 0 : hovered ? 0.08 : 1;
    floatAmp += (targetFloatAmp - floatAmp) * (reduced ? 1 : Math.min(1, dtSec * 12));
    const musicBobY =
      !reduced && isPlayingMusic ? Math.abs(Math.sin(timeSec * 5.2)) * -4.5 * floatAmp : 0;
    const musicBobDeg = !reduced && isPlayingMusic ? Math.sin(timeSec * 2.6) * 5.5 : 0;
    const floatY = reduced ? 0 : Math.sin(timeSec * 1.75) * 6.0 * floatAmp + musicBobY;
    const floatX = reduced ? 0 : Math.cos(timeSec * 1.1) * 3.0 * floatAmp;
    const breathe = reduced ? 1 : 1 + Math.sin(timeSec * 2.15) * 0.02 * floatAmp;

    const motionStretchY = reduced
      ? 0
      : Math.max(-0.08, Math.min(0.08, -posSpring.vy * 0.00025 + scrollVelocity * 0.002));
    const popSquash = reduced ? 0 : (popSpring.value - 1) * 0.22;
    const scaleBase = (sizeSpring.value / BASE_STAGE_SIZE) * popSpring.value;
    const sx = scaleBase * breathe * (1 - motionStretchY * 0.55 - popSquash * 0.26);
    const sy = scaleBase * breathe * (1 + motionStretchY + popSquash * 0.22);
    const curiousHeadTilt = activeEmotion === 'curious' ? 7 : 0;
    const dizzyWobble = activeEmotion === 'dizzy' ? Math.sin(timeSec * 9.5) * 9 : 0;
    const bankDeg = reduced
      ? 0
      : Math.max(
          -18,
          Math.min(
            18,
            posSpring.vx * 0.042 +
              look.x * 4.2 +
              curiousHeadTilt +
              musicBobDeg +
              dizzyWobble +
              Math.sin(timeSec * 1.15) * 2.2
          )
        );
    const totalRotateDeg = bankDeg + spinSpring.value;

    const hitScale = sizeSpring.value / BASE_STAGE_SIZE;
    shellEl.style.transform = `translate3d(${posSpring.x.toFixed(2)}px, ${posSpring.y.toFixed(2)}px, 0)`;
    coreBtn.style.transform = `translate(-50%, -50%) scale(${hitScale.toFixed(4)})`;
    floatRigEl.style.transform = `translate(-50%, -50%) translate3d(${floatX.toFixed(2)}px, ${floatY.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)}) rotate(${totalRotateDeg.toFixed(2)}deg)`;

    hostEl.style.setProperty(
      '--mascot-ring-rot',
      `${(ringSpring.value + timeSec * 11).toFixed(2)}deg`
    );
    if (!reduced) {
      motePhaseSec += dtSec * (1 + chargeLevel * 4.2);
    }
    hostEl.style.setProperty(
      '--mascot-mote-rot',
      `${(-motePhaseSec * 36).toFixed(2)}deg`
    );
    hostEl.style.setProperty('--mascot-ear-perky', currentParams.earPerky.toFixed(3));
    hostEl.style.setProperty('--mascot-ear-tilt', `${(look.x * 6).toFixed(2)}deg`);
    hostEl.style.setProperty('--mascot-ear-l-rot', `${earLSpring.value.toFixed(2)}deg`);
    hostEl.style.setProperty('--mascot-ear-r-rot', `${earRSpring.value.toFixed(2)}deg`);
    hostEl.style.setProperty('--mascot-tail-rot', `${tailSpring.value.toFixed(2)}deg`);

    // Kitsunebi trail dots update
    const speed = Math.hypot(posSpring.vx, posSpring.vy);
    if (!reduced && (speed > 115 || isFlinging) && now - lastTrailSpawnMs > 46) {
      lastTrailSpawnMs = now;
      const slot = trailPoints[trailCursor % trailPoints.length]!;
      slot.x = posSpring.x + (Math.random() - 0.5) * 10;
      slot.y = posSpring.y + (Math.random() - 0.5) * 10;
      slot.alpha = isFlinging ? 0.72 : 0.45;
      trailCursor += 1;
    }
    for (let i = 0; i < trailDots.length; i++) {
      const pt = trailPoints[i]!;
      const dot = trailDots[i]!;
      if (reduced || pt.alpha <= 0.02) {
        pt.alpha = 0;
        if (trailLastAlpha[i] !== 0) {
          trailLastAlpha[i] = 0;
          dot.style.opacity = '0';
        }
      } else {
        pt.alpha *= Math.pow(0.88, dtMs / 16.67);
        const s = 0.45 + pt.alpha * 0.75;
        trailLastAlpha[i] = pt.alpha;
        dot.style.opacity = pt.alpha.toFixed(3);
        dot.style.transform = `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0) scale(${s.toFixed(2)})`;
      }
    }

    if (!bubbleEl.hidden) {
      positionBubble();
    }

    if (!hasGl || contextLost || !gl) {
      fbEyes.forEach((eyeEl, idx) => {
        const isLeft = idx === 0;
        const openScale = isLeft ? currentParams.opennessL : currentParams.opennessR;
        const arc = currentParams.arcCurve;
        const eyeY = arc > 0.5 || (winkWeight > 0.5 && isLeft) ? 0.28 : 1 - blink * 0.85;
        eyeEl.style.transform = `translate(${(look.x * 6).toFixed(1)}px, ${(-look.y * 5).toFixed(1)}px) scaleY(${(openScale * eyeY).toFixed(2)})`;
      });
      if (!reduced && visible) scheduleFrame();
      return;
    }

    const cTop = paletteRgb.top;
    const cBot = paletteRgb.bot;
    const cRim = paletteRgb.rim;
    const cContour = paletteRgb.contour;
    const cEye = paletteRgb.eye;
    const cIris = paletteRgb.iris;
    const cBlush = paletteRgb.blush;
    const cSpark = paletteRgb.spark;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uResolution, canvas.width, canvas.height);
    gl.uniform1f(uTime, timeSec);
    gl.uniform2f(uLook, look.x, look.y);
    gl.uniform1f(uBlink, blink);
    gl.uniform1f(uOpenL, currentParams.opennessL);
    gl.uniform1f(uOpenR, currentParams.opennessR);
    gl.uniform1f(uArcCurve, currentParams.arcCurve);
    gl.uniform1f(uWink, winkWeight);
    gl.uniform1f(uEyeScale, currentParams.eyeScale);
    gl.uniform1f(uBlush, currentParams.cheekBlush);
    gl.uniform1f(uBrowTilt, currentParams.browTilt);
    gl.uniform1f(uSparkle, currentParams.sparkle);
    gl.uniform1f(uMouthCurve, currentParams.mouthCurve);
    gl.uniform1f(uForeheadGlow, currentParams.foreheadGlow);
    gl.uniform1f(uLidRaise, currentParams.lidRaise);
    gl.uniform1f(uEyeAsym, currentParams.eyeAsym);
    gl.uniform1f(uStarEye, currentParams.starEye);
    gl.uniform1f(uHeartEye, currentParams.heartEye);
    gl.uniform1f(uDizzyEye, currentParams.dizzyEye);
    gl.uniform1f(uIsLight, theme === 'light' ? 1.0 : 0.0);

    gl.uniform3f(uBodyTop, cTop[0], cTop[1], cTop[2]);
    gl.uniform3f(uBodyBottom, cBot[0], cBot[1], cBot[2]);
    gl.uniform3f(uRim, cRim[0], cRim[1], cRim[2]);
    gl.uniform3f(uContour, cContour[0], cContour[1], cContour[2]);
    gl.uniform3f(uEye, cEye[0], cEye[1], cEye[2]);
    gl.uniform3f(uIrisGlow, cIris[0], cIris[1], cIris[2]);
    gl.uniform3f(uBlushCol, cBlush[0], cBlush[1], cBlush[2]);
    gl.uniform3f(uSparkCol, cSpark[0], cSpark[1], cSpark[2]);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
    if (!reduced && visible) scheduleFrame();
  };

  requestStaticRender();

  return {
    setTheme(nextTheme, nextAccent, announce = false) {
      const themeChanged = theme !== nextTheme;
      const accentChanged = accent !== nextAccent;
      theme = nextTheme;
      accent = nextAccent;
      syncPaletteCss();
      if (mqReduce.matches) requestStaticRender();

      if (announce && visible) {
        wakeFromIdleNap(false);
        popSpring.velocity += 3.2;
        flickEars(0.95);
        triggerSparkBurst();
        if (themeChanged) {
          overrideEmotion = nextTheme === 'light' ? 'starry' : 'wink';
          overrideUntilMs = performance.now() + 2100;
          showBubble(
            dialogueDeck.action(nextTheme === 'light' ? 'theme-light' : 'theme-dark'),
            2300
          );
        } else if (accentChanged) {
          overrideEmotion = 'excited';
          overrideUntilMs = performance.now() + 1900;
          showBubble(dialogueDeck.action('accent-change'), 2200);
        }
      }
    },
    pulseEmotion(emotion, durationMs = 2000, message) {
      wakeFromIdleNap(false);
      overrideEmotion = emotion;
      overrideUntilMs = performance.now() + durationMs;
      popSpring.velocity += 3.4;
      flickEars(0.95);
      if (
        emotion === 'excited' ||
        emotion === 'happy' ||
        emotion === 'starry' ||
        emotion === 'love'
      ) {
        triggerSparkBurst();
      }
      syncDomAttributes(emotion);
      if (message) {
        showBubble(message, Math.min(2500, durationMs));
      }
      if (mqReduce.matches) requestStaticRender();
    },
    reactAction(emotion, action, durationMs = 2000) {
      wakeFromIdleNap(false);
      overrideEmotion = emotion;
      overrideUntilMs = performance.now() + durationMs;
      popSpring.velocity += 3.5;
      flickEars(1.0);
      if (
        emotion === 'excited' ||
        emotion === 'happy' ||
        emotion === 'starry' ||
        emotion === 'love'
      ) {
        triggerSparkBurst();
      }
      syncDomAttributes(emotion);
      showBubble(dialogueDeck.action(action), Math.min(2500, durationMs));
    },
    escortElement(el, mode = 'right-side', action, emotion = 'curious') {
      if (!el || mqReduce.matches || isDragging || treatActive) return;
      wakeFromIdleNap(false);
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const perch = computeDomPerchTarget(
        rect,
        mode,
        window.innerWidth,
        window.innerHeight,
        sizeSpring.value
      );
      isFlinging = false;
      isPeekingPhone = mode === 'top-corner';
      wanderTargetX = perch.x;
      wanderTargetY = perch.y;
      navPhase = 'traveling';
      navPhaseEndsAtMs = animClockMs + 1900;
      domAnchorUntilMs = performance.now() + 3400;

      overrideEmotion = emotion;
      overrideUntilMs = performance.now() + 2400;
      flickEars(0.85);
      if (action) {
        showBubble(dialogueDeck.action(action), 2300);
      }
      syncDomAttributes(emotion);
    },
    notifyPlayback(playing) {
      isPlayingMusic = playing;
      if (playing) {
        wakeFromIdleNap(false);
        overrideEmotion = 'happy';
        overrideUntilMs = performance.now() + 1800;
        flickEars(0.8);
      }
    },
    notifySearch(active, queryLength = 0) {
      isSearching = active;
      if (active) {
        wakeFromIdleNap(false);
        overrideEmotion = 'curious';
        overrideUntilMs = performance.now() + 1900;
        if (!searchHintShown && queryLength === 0) {
          searchHintShown = true;
          showBubble(dialogueDeck.action('search-assist'), 2200);
        }
      }
    },
    notifyPhoneTab(tab) {
      wakeFromIdleNap(false);
      const tabEmotion: MascotEmotion =
        tab === 'updates'
          ? 'excited'
          : tab === 'browse'
          ? 'focused'
          : tab === 'history'
          ? 'curious'
          : tab === 'more'
          ? 'wink'
          : 'happy';
      perchOnPhoneCorner(tabEmotion, 2600);
      if (tab === 'updates') {
        this.reactAction('excited', 'tab-updates', 1700);
      } else if (tab === 'browse') {
        this.reactAction('focused', 'tab-browse', 1700);
      } else {
        overrideEmotion = tabEmotion;
        overrideUntilMs = performance.now() + 1400;
        flickEars(0.75);
        syncDomAttributes(tabEmotion);
      }
    },
    reactAnime(animeId, action) {
      wakeFromIdleNap(false);
      const reaction = dialogueDeck.anime(animeId, action);
      perchOnPhoneCorner(reaction.emotion, 2800);
      overrideEmotion = reaction.emotion;
      overrideUntilMs = performance.now() + 2400;
      popSpring.velocity += 3.6;
      flickEars(1.0);
      if (
        reaction.emotion === 'excited' ||
        reaction.emotion === 'starry' ||
        reaction.emotion === 'love'
      ) {
        triggerSparkBurst();
      }
      if (action === 'play') {
        playKitsuneChime('click');
      }
      syncDomAttributes(reaction.emotion);
      showBubble(reaction.message, 2400);
    },
    dropTreat() {
      spawnTreat();
    },
    dismissTour() {
      cancelTour(true);
    },
    setVisible(nextVisible) {
      if (visible === nextVisible) return;
      visible = nextVisible;
      hostEl.classList.toggle('is-ready', nextVisible);
      if (nextVisible) {
        lastPerf = performance.now();
        lastActivityPerf = lastPerf;
        popSpring.value = 0.72;
        popSpring.velocity = 4.4;
        flickEars(0.8);
        if (!mqReduce.matches) {
          overrideEmotion = 'happy';
          overrideUntilMs = performance.now() + 1450;
          navPhase = 'resting';
          navPhaseEndsAtMs = animClockMs + 950;
        }
        requestStaticRender();
        if (!greetedThisSession) {
          greetedThisSession = true;
          const greeting = dialogueDeck.greeting(new Date().getHours(), bond.visits);
          greetingTimer = window.setTimeout(() => {
            if (!destroyed && visible && bubbleEl.hidden) {
              overrideEmotion = greeting.emotion;
              overrideUntilMs = performance.now() + 2500;
              showBubble(greeting.message, 5200, {
                label: 'Montre-moi →',
                onClick: () => runTourStep(0),
              });
              if (mqReduce.matches) requestStaticRender();
            }
          }, 680);
        }
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      rafId = 0;
      if (bubbleTimer !== null) window.clearTimeout(bubbleTimer);
      if (burstTimer !== null) window.clearTimeout(burstTimer);
      if (greetingTimer !== null) window.clearTimeout(greetingTimer);
      if (tourScrollTimer !== null) window.clearTimeout(tourScrollTimer);
      if (targetPulseTimer !== null) window.clearTimeout(targetPulseTimer);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUpOrCancel);
      window.removeEventListener('pointercancel', onPointerUpOrCancel);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      mqReduce.removeEventListener?.('change', onReduceChange);
      coreBtn.removeEventListener('pointerdown', onCorePointerDown);
      coreBtn.removeEventListener('pointerenter', onCoreEnter);
      coreBtn.removeEventListener('pointerleave', onCoreLeave);
      coreBtn.removeEventListener('click', onCoreClick);
      coreBtn.removeEventListener('dblclick', onCoreDblClick);
      coreBtn.removeEventListener('contextmenu', onCoreContextMenu);
      tourBtn.removeEventListener('click', onTourBtnClick);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      if (audioCtx && audioCtx.state !== 'closed') {
        void audioCtx.close().catch(() => undefined);
      }
      if (gl) {
        gl.deleteProgram(program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        gl.deleteBuffer(buffer);
      }
      hostEl.innerHTML = '';
    },
  };
}
