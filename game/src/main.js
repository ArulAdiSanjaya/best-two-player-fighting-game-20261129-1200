// EMBER CLASH — entry point. Fixed-timestep loop (60 Hz), canvas scaling,
// menu input, pause/mute, and the ?shot= staging used for screenshots.
// Exposes window.__fight for play-testing: { world, input, sound }.
import { VIEW } from './config.js';
import { Input, P1_KEYS, P2_KEYS } from './input.js';
import { Sound } from './audio.js';
import { World, SCREEN_FIGHT, SCREEN_INTRO, SCREEN_MATCH_END, SCREEN_ROUND_END, SCREEN_TITLE } from './world.js';
import { draw, hitButton } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = new Input();
input.attach(canvas);
const sound = new Sound();
const world = new World();

world.onSwing = () => sound.swing();
world.onHit = (heavy) => sound.hit(!heavy);
world.onBlock = () => sound.block();
world.onJump = () => sound.jump();
world.onDash = () => sound.dash();
world.onKo = () => sound.ko();
world.onBell = () => sound.bell();
world.onWin = () => sound.win();

window.__fight = { world, input, sound };

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotSeed = Number(params.get('seed') || 7);
let shotMode = false;
if (shotName) {
  shotMode = true;
  stageShot(shotName, world, Number.isFinite(shotSeed) ? shotSeed : 7);
  document.title = `EMBER CLASH — shot ${shotName}`;
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

let last = performance.now();
let acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(100, now - last);
  last = now;
  input.frame = world.frame;
  if (shotMode) {
    // Staged screenshot: draw the frozen frame, do not advance the world.
    draw(ctx, world, input);
    input.clearPressed();
    return;
  }
  acc += dt;
  const stepMs = 1000 / 60;
  let steps = 0;
  while (acc >= stepMs && steps < 5) {
    acc -= stepMs;
    steps += 1;
    tick();
  }
  if (steps === 5) acc = 0;
  draw(ctx, world, input);
  input.clearPressed();
}

function tick() {
  // Global keys.
  if (input.wasPressed('KeyM')) {
    const muted = sound.toggleMute();
    announce(muted ? 'Sound muted' : 'Sound on');
  }
  if (input.wasPressed('Escape')) {
    if (world.screen === SCREEN_MATCH_END) {
      world.reset();
    } else if (world.screen === SCREEN_FIGHT || world.screen === SCREEN_INTRO || world.screen === SCREEN_ROUND_END) {
      world.paused = !world.paused;
      sound.click();
    }
  }
  if (world.paused) {
    if (input.wasPressed('KeyR')) { world.paused = false; world.startMatch(world.mode); }
    return;
  }

  if (world.screen === SCREEN_TITLE) {
    if (input.wasPressed('Digit1') || input.wasPressed('Numpad1')) {
      world.menuIndex = 0;
      sound.ensure();
      sound.click();
      world.startMatch('versus');
      announce('Two player match started');
      return;
    }
    if (input.wasPressed('Digit2') || input.wasPressed('Numpad2')) {
      world.menuIndex = 1;
      sound.ensure();
      sound.click();
      world.startMatch('cpu');
      announce('Match versus CPU started');
      return;
    }
    if (input.wasPressed('ArrowLeft') || input.wasPressed('KeyA')) world.menuIndex = 0;
    if (input.wasPressed('ArrowRight') || input.wasPressed('KeyD')) world.menuIndex = 1;
    if (input.wasPressed('Enter')) {
      sound.ensure();
      sound.click();
      world.startMatch(world.menuIndex === 1 ? 'cpu' : 'versus');
      return;
    }
    if (input.consumeClick()) {
      const hit = hitButton(input.mouse.x, input.mouse.y);
      if (hit === 'versus' || hit === 'cpu') {
        sound.ensure();
        sound.click();
        world.startMatch(hit);
        announce(hit === 'cpu' ? 'Match versus CPU started' : 'Two player match started');
        return;
      }
    }
    world.frame += 1; // idle animation on the title screen
    return;
  }

  if (world.screen === SCREEN_MATCH_END) {
    if (input.wasPressed('Enter')) { sound.click(); world.startMatch(world.mode); return; }
    if (input.consumeClick()) {
      const hit = hitButton(input.mouse.x, input.mouse.y);
      if (hit === 'rematch') { sound.click(); world.startMatch(world.mode); return; }
      if (hit === 'menu') { sound.click(); world.reset(); return; }
    }
    world.step({ move: 0, jump: false, crouch: false, jab: false, heavy: false, low: false, dashLeft: false, dashRight: false },
      { move: 0, jump: false, crouch: false, jab: false, heavy: false, low: false, dashLeft: false, dashRight: false });
    return;
  }

  sound.ensure();
  const in1 = input.playerState(P1_KEYS);
  const in2 = input.playerState(P2_KEYS);
  world.step(in1, in2);
}

requestAnimationFrame(frame);
