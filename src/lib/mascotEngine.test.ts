import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MascotZone,
  SECTION_DIALOGUE_BANKS,
  WANDER_DIRECTIONS,
  WanderDirection,
  blendEmotionParams,
  clampLookVector,
  computeDomPerchTarget,
  computeNextWanderTarget,
  computeScrollChoreography,
  createDialogueDeck,
  getAllUniqueNoaMessages,
  getAnimeReaction,
  getEmotionParams,
  getMascotActionMessage,
  getMascotReactionMessage,
  getTimeOfDayGreeting,
  pickAutonomousEmotion,
  resolveManpuForEmotion,
  resolveMascotPalette,
  stepFlingPhysics,
  stepScalarSpring,
  stepSpring2D,
} from './mascotEngine';

test('scroll choreography shifts position, size, zone, state, and emotion smoothly across the page', () => {
  const hero = computeScrollChoreography(0, 1440, 900);
  const promise = computeScrollChoreography(0.18, 1440, 900);
  const featuresMid = computeScrollChoreography(0.34, 1440, 900);
  const ocean = computeScrollChoreography(1.0, 1440, 900);

  assert.equal(hero.zone, 'hero');
  assert.equal(hero.state, 'greeting');
  assert.equal(hero.emotion, 'neutral');
  assert.ok(hero.x > 1300, 'Hero places mascot safely in outer right gutter');
  assert.equal(hero.size, 98);

  assert.equal(promise.zone, 'promise');
  assert.equal(promise.state, 'curious');
  assert.ok(promise.x < 120, 'Promise places mascot safely in outer left gutter');
  assert.ok(promise.size < hero.size, 'Mascot scales down smoothly after hero');

  assert.equal(featuresMid.zone, 'features');
  assert.equal(featuresMid.emotion, 'excited');

  assert.equal(ocean.zone, 'ocean');
  assert.equal(ocean.state, 'resting');
  assert.equal(ocean.emotion, 'sleepy');
  assert.ok(ocean.x > 1280, 'Ocean settles mascot on lower-right above waves');
});

test('mobile choreography keeps mascot safely inside compact viewport bounds', () => {
  for (const progress of [0, 0.25, 0.5, 0.75, 1]) {
    const target = computeScrollChoreography(progress, 390, 844);
    assert.equal(target.isMobile, true);
    assert.ok(target.size <= 56 && target.size >= 44);
    assert.ok(target.x - target.size / 2 >= 8);
    assert.ok(target.x + target.size / 2 <= 386);
    assert.ok(target.y + target.size / 2 <= 844);
  }
});

test('clampLookVector scales proportionally inside radius and clamps unit circle outside', () => {
  const inside = clampLookVector(100, -50, 200);
  assert.equal(inside.x, 0.5);
  assert.equal(inside.y, -0.25);

  const outside = clampLookVector(600, 800, 200);
  assert.ok(Math.abs(Math.hypot(outside.x, outside.y) - 1) < 1e-6);
  assert.ok(outside.x > 0 && outside.y > 0);
});

test('spring integrators converge toward target smoothly without NaN or divergence', () => {
  let scalar = { value: 0, velocity: 0 };
  for (let i = 0; i < 180; i++) {
    scalar = stepScalarSpring(scalar, 120, 140, 18, 1 / 60);
  }
  assert.ok(Math.abs(scalar.value - 120) < 0.25);

  let pos = { x: 100, y: 100, vx: 0, vy: 0 };
  for (let i = 0; i < 180; i++) {
    pos = stepSpring2D(pos, 800, 500, 130, 18, 1 / 60);
  }
  assert.ok(Math.abs(pos.x - 800) < 0.5);
  assert.ok(Math.abs(pos.y - 500) < 0.5);
});

test('emotion parameters and blending cover all expressive states cleanly', () => {
  const happy = getEmotionParams('happy');
  const sleepy = getEmotionParams('sleepy');
  const surprised = getEmotionParams('surprised');
  const starry = getEmotionParams('starry');
  const love = getEmotionParams('love');
  const curious = getEmotionParams('curious');
  const smug = getEmotionParams('smug');
  const dizzy = getEmotionParams('dizzy');

  assert.equal(happy.arcCurve, 1);
  assert.equal(sleepy.arcCurve, -1);
  assert.ok(surprised.eyeScale > 1.2);
  assert.equal(happy.mouthCurve, 1.0);
  assert.ok(surprised.mouthCurve < 0);
  assert.ok(getEmotionParams('excited').foreheadGlow > happy.foreheadGlow);
  assert.equal(starry.starEye, 1);
  assert.equal(love.heartEye, 1);
  assert.equal(dizzy.dizzyEye, 1);
  assert.ok(curious.eyeAsym > 0.5);
  assert.ok(smug.lidRaise > 0.35);

  const mid = blendEmotionParams(sleepy, happy, 0.5);
  assert.equal(mid.arcCurve, 0);
  assert.ok(mid.opennessL > sleepy.opennessL && mid.opennessL < happy.opennessL);
  assert.ok(mid.mouthCurve > sleepy.mouthCurve && mid.mouthCurve < happy.mouthCurve);
  assert.ok(mid.foreheadGlow > sleepy.foreheadGlow && mid.foreheadGlow < happy.foreheadGlow);

  const blendedSpecial = blendEmotionParams(love, starry, 0.5);
  assert.equal(blendedSpecial.heartEye, 0.5);
  assert.equal(blendedSpecial.starEye, 0.5);

  const blendedDizzy = blendEmotionParams(happy, dizzy, 0.5);
  assert.equal(blendedDizzy.dizzyEye, 0.5);

  const nextMood = pickAutonomousEmotion('features', 'happy', () => 0.3);
  assert.notEqual(nextMood, 'happy');
});

test('resolveMascotPalette adapts body and eye contrast to light/dark themes and phone accents', () => {
  const light = resolveMascotPalette('light', 'noir_crimson');
  const dark = resolveMascotPalette('dark', 'noir_crimson');
  const slate = resolveMascotPalette('dark', 'midnight_slate');

  assert.notEqual(light.bodyTop, dark.bodyTop);
  assert.notEqual(light.eye, dark.eye);
  assert.equal(light.bodyTop, '#FFFDF7', 'Light mode mascot should be bright warm ivory synchronized with page');
  assert.equal(light.rim, '#EDCE56');
  assert.equal(slate.hanko, '#0284C7');
  assert.ok(light.contour.length > 0 && dark.contour.length > 0);
  const winkA = getMascotReactionMessage('wink', 'features', 0);
  const winkB = getMascotReactionMessage('wink', 'features', 1);
  assert.ok(winkA.length > 0 && winkB.length > 0);
  assert.notEqual(winkA, winkB);
  assert.ok(getMascotReactionMessage('starry', 'hero', 0).length > 0);
  assert.ok(getMascotReactionMessage('love', 'hero', 0).length > 0);
  assert.ok(getMascotReactionMessage('smug', 'hero', 0).length > 0);
  assert.ok(getMascotReactionMessage('shy', 'hero', 0).length > 0);
  assert.ok(getMascotReactionMessage('dizzy', 'hero', 0).length > 0);
  assert.ok(getMascotActionMessage('double-click', 0).length > 0);
  assert.ok(getMascotActionMessage('theme-light', 0).length > 0);
  assert.ok(getMascotActionMessage('rapid-poke', 0).length > 0);
  assert.ok(getMascotActionMessage('treat-eat', 0).length > 0);
  assert.ok(getMascotActionMessage('wall-bounce', 0).length > 0);
});

test('computeNextWanderTarget generates varied multi-directional waypoints within safe viewport bounds', () => {
  assert.ok(WANDER_DIRECTIONS.includes('vertical-left-up'));
  assert.ok(WANDER_DIRECTIONS.includes('vertical-right-up'));
  assert.ok(WANDER_DIRECTIONS.includes('horizon-left-up'));

  let x = 1340;
  let y = 720;
  let prevDir: WanderDirection | null = null;
  const seenDirs = new Set<WanderDirection>();

  let seed = 0.13;
  const pseudoRng = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  for (let i = 0; i < 24; i++) {
    const next = computeNextWanderTarget(x, y, 1440, 900, 88, 'happy', prevDir, pseudoRng);
    assert.ok(next.x >= 50 && next.x <= 1390, 'Desktop wander X stays inside viewport');
    assert.ok(next.y >= 100 && next.y <= 850, 'Desktop wander Y stays inside viewport');
    assert.ok(next.durationMs >= 1300 && next.durationMs <= 3000);
    seenDirs.add(next.direction);
    x = next.x;
    y = next.y;
    prevDir = next.direction;
  }

  assert.ok(seenDirs.size >= 4, 'Mascot explores multiple directions over consecutive hops');

  const mobileNext = computeNextWanderTarget(340, 740, 390, 844, 52, 'neutral', 'left', () => 0.45);
  assert.ok(mobileNext.x >= 38 && mobileNext.x <= 352);
  assert.ok(mobileNext.y >= 100 && mobileNext.y <= 804);
});

test('stepFlingPhysics reflects elastically off viewport walls and clamps within bounds', () => {
  const hitRight = stepFlingPhysics(
    { x: 1385, y: 300, vx: 600, vy: -200 },
    50,
    1390,
    90,
    850,
    1 / 60
  );
  assert.equal(hitRight.bouncedX, true);
  assert.equal(hitRight.bouncedY, false);
  assert.equal(hitRight.spring.x, 1390);
  assert.ok(hitRight.spring.vx < 0, 'X velocity reverses after wall impact');
  assert.ok(hitRight.impactSpeed > 500);

  const hitTopLeft = stepFlingPhysics(
    { x: 52, y: 91, vx: -500, vy: -400 },
    50,
    1390,
    90,
    850,
    1 / 60
  );
  assert.equal(hitTopLeft.bouncedX, true);
  assert.equal(hitTopLeft.bouncedY, true);
  assert.ok(hitTopLeft.spring.vx > 0 && hitTopLeft.spring.vy > 0);
});

test('DOM perch helper, manpu resolver, anime reactions, and time greetings behave deterministically', () => {
  const rect = { left: 700, right: 1020, top: 140, bottom: 760, width: 320, height: 620 };
  const corner = computeDomPerchTarget(rect, 'top-corner', 1440, 900, 88);
  assert.ok(corner.x >= 900 && corner.y >= 100);

  const leftSide = computeDomPerchTarget(rect, 'left-side', 1440, 900, 88);
  assert.ok(leftSide.x < rect.left);

  assert.equal(resolveManpuForEmotion('dizzy'), 'dizzy');
  assert.equal(resolveManpuForEmotion('happy', { playingMusic: true }), 'note');
  assert.equal(resolveManpuForEmotion('curious', { searching: true }), 'bulb');
  assert.equal(resolveManpuForEmotion('neutral', { scouting: true }), 'question');
  assert.equal(resolveManpuForEmotion('love'), 'heart');

  const bleachPlay = getAnimeReaction('bleach', 'play', 0);
  assert.equal(bleachPlay.emotion, 'starry');
  assert.ok(bleachPlay.message.toLowerCase().includes('bankai'));

  const nightGreeting = getTimeOfDayGreeting(1, 1);
  assert.equal(nightGreeting?.emotion, 'sleepy');
  const returnGreeting = getTimeOfDayGreeting(14, 3);
  assert.equal(returnGreeting?.emotion, 'happy');
});

test('Noa dialogue bank contains >= 100 unique French messages per page section and shuffle deck avoids repeats', () => {
  const zones: MascotZone[] = ['hero', 'promise', 'features', 'install', 'faq', 'ocean'];
  for (const zone of zones) {
    const entries = SECTION_DIALOGUE_BANKS[zone];
    const uniqueZone = new Set(entries.map((entry) => entry.message.trim()));
    assert.ok(
      entries.length >= 100,
      `Expected >= 100 entries for section "${zone}", got ${entries.length}`
    );
    assert.equal(
      uniqueZone.size,
      entries.length,
      `Section "${zone}" should not contain duplicate messages (${uniqueZone.size}/${entries.length})`
    );
  }

  const uniqueMessages = getAllUniqueNoaMessages();
  assert.ok(
    uniqueMessages.length >= 600,
    `Expected >= 600 total unique messages across sections and contexts, got ${uniqueMessages.length}`
  );
  assert.ok(uniqueMessages.every((msg) => msg.trim().length >= 6));

  let seed = 0.27;
  const rng = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const deck = createDialogueDeck(rng);

  // Exhaust all 10 happy messages without any duplicates
  const seenHappy = new Set<string>();
  for (let i = 0; i < 10; i++) {
    seenHappy.add(deck.reaction('happy', 'hero'));
  }
  assert.equal(seenHappy.size, 10, 'Deck yields 10 distinct happy lines before repeating');

  // Exhaust all section lines for each zone without repeating
  for (const zone of zones) {
    const total = SECTION_DIALOGUE_BANKS[zone].length;
    const seenSection = new Set<string>();
    for (let i = 0; i < total; i++) {
      seenSection.add(deck.section(zone).message);
    }
    assert.equal(
      seenSection.size,
      total,
      `Section deck "${zone}" should yield all ${total} unique lines before repeating`
    );
  }

  // Verify idle whispers & time greetings work across zones
  const whisper = deck.whisper({
    zone: 'features',
    isPeekingPhone: false,
    hour: 16,
    activeEmotion: 'curious',
  });
  assert.ok(whisper.message.length > 0);
  const peekWhisper = deck.whisper({
    zone: 'hero',
    isPeekingPhone: true,
    hour: 21,
    activeEmotion: 'wink',
  });
  assert.ok(peekWhisper.message.length > 0);

  const eveningGreet = deck.greeting(20, 1);
  assert.ok(eveningGreet.message.length > 0);
});

