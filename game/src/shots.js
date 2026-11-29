// Screenshot scenes behind ?shot=start|play|clash|end. Each scene plays the real
// rules forward from a fresh world with scripted inputs and a fixed seed, so the
// frame is what a real game looks like and the same seed always gives the same
// frame. If a scripted fight does not reach a KO by the cap, the KO is forced
// through the world's real end-round path.
import { SCREEN_FIGHT, SCREEN_MATCH_END, SCREEN_ROUND_END, SCREEN_TITLE } from './world.js';
import { mulberry32 } from './rng.js';

const STEP = 1 / 60;
const EMPTY = { move: 0, jump: false, crouch: false, jab: false, heavy: false, low: false, dashLeft: false, dashRight: false };

function scripted(world, frames, p1Plan, p2Plan) {
  for (let i = 0; i < frames; i += 1) {
    if (world.screen === SCREEN_ROUND_END || world.screen === SCREEN_MATCH_END) break;
    world.step(p1Plan(i, world), p2Plan(i, world));
  }
}

function approach(i, world, me, foe) {
  const gap = Math.abs(foe.x - me.x);
  const dir = foe.x > me.x ? 1 : -1;
  const input = { ...EMPTY, move: gap > 90 ? dir : 0 };
  if (gap <= 95 && i % 26 === 4) input.jab = true;
  if (gap <= 130 && i % 52 === 20) input.heavy = true;
  if (gap <= 100 && i % 40 === 30) input.low = true;
  return input;
}

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world, seed = 7) {
  world.rng = mulberry32(seed);
  world.reset();
  world.rng = mulberry32(seed);
  if (name !== 'play' && name !== 'clash' && name !== 'end') {
    world.screen = SCREEN_TITLE;
    return SCREEN_TITLE;
  }
  world.startMatch('versus');
  // Skip the intro banner: jump straight into the fight.
  world.screen = SCREEN_FIGHT;
  world.banner = null;
  world.frame = 100;

  if (name === 'play') {
    // Six seconds of trading blows: both close in and exchange jabs, heavies
    // and low kicks. Health drops on both sides; a combo may be showing.
    scripted(world, 360,
      (i, w) => approach(i, w, w.p1, w.p2),
      (i, w) => approach(i + 13, w, w.p2, w.p1));
    recenter(world);
    return SCREEN_FIGHT;
  }

  if (name === 'clash') {
    // Both fighters point-blank, mid-heavy-attack, sparks in the air.
    world.p1.x = 560;
    world.p2.x = 720;
    world.p1.hp = 82;
    world.p2.hp = 74;
    scripted(world, 60,
      (i) => ({ ...EMPTY, heavy: i === 10, jab: i === 34 }),
      (i) => ({ ...EMPTY, heavy: i === 12, jab: i === 30 }));
    // Freeze both in their heavy startup/active pose for the frame.
    world.p1.state = 'attack'; world.p1.move = 'heavy'; world.p1.movePhase = 'active'; world.p1.moveFrame = 13;
    world.p2.state = 'attack'; world.p2.move = 'heavy'; world.p2.movePhase = 'startup'; world.p2.moveFrame = 11;
    world._sparks(640, 480, '#ffd23e', 14);
    world._sparks(640, 500, '#ffffff', 8);
    return SCREEN_FIGHT;
  }

  // end: fight until a real KO, then hold the K.O. banner frame.
  let guard = 0;
  while (world.screen === SCREEN_FIGHT && guard < 60 * 45) {
    const i = guard;
    world.step(
      approach(i, world, world.p1, world.p2),
      { ...EMPTY, move: 0, crouch: i % 30 < 12 },
    );
    guard += 1;
  }
  if (world.screen === SCREEN_FIGHT) {
    // P2 never fell: land the finishing blow through the real KO path.
    world.p2.hp = 1;
    world.p1.x = world.p2.x - 90;
    world.p1.facing = 1;
    world.p1.state = 'attack';
    world.p1.move = 'heavy';
    world.p1.movePhase = 'active';
    world.p1.moveFrame = 13;
    world.p1.hasHit = false;
    world._resolveHits();
  }
  // Let the slow-mo play until the loser is flat on the ground under the banner.
  for (let i = 0; i < 44; i += 1) world.step(EMPTY, EMPTY);
  recenter(world);
  return world.screen;
}

/** Shift both fighters so their midpoint is screen centre (fights drift to a wall). */
function recenter(world) {
  const mid = (world.p1.x + world.p2.x) / 2;
  const shift = 640 - mid;
  world.p1.x += shift;
  world.p2.x += shift;
  for (const p of world.particles) p.x += shift;
}
