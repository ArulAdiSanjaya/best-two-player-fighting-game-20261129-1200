// Fighter state and drawing. Both fighters are original characters drawn from
// canvas shapes, with readable silhouettes: Kira the ember fox is slim, quick,
// with fox ears and a tail; Bram the stone guardian is broad, slow, with rock
// shoulders and a heavy brow. Poses are driven by the fighter's state machine.
import { FIGHTERS, GROUND_Y } from './config.js';

/** Create a fighter's runtime state. `side` is 0 (left, P1) or 1 (right, P2). */
export function makeFighter(defId, side, x) {
  const def = FIGHTERS[defId];
  return {
    def, side,
    x, y: GROUND_Y, vx: 0, vy: 0,
    facing: side === 0 ? 1 : -1,
    hp: 100, roundsWon: 0,
    state: 'idle', // idle | walk | dash | jump | crouch | attack | block | hit | blockstun | ko | win
    stateFrame: 0,
    move: null, // active move id
    movePhase: 'none', // startup | active | recover
    moveFrame: 0,
    hasHit: false,
    onGround: true,
    blocking: false,
    walkPhase: 0,
    combo: 0, // hits this fighter has landed in the current chain
    comboTimer: 0,
    flash: 0, // white hit-flash frames
    koFall: 0,
  };
}

function capsule(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Where the attacking limb's tip is, so impacts and sparks land on the hit. */
export function attackTip(f) {
  const d = f.def;
  const reach = d.reach[f.move] ?? 60;
  const dir = f.facing;
  if (f.move === 'low' || f.move === 'air') {
    return { x: f.x + dir * (reach * 0.9), y: f.y - 26 };
  }
  if (f.move === 'heavy') {
    return { x: f.x + dir * (reach * 0.85), y: f.y - d.height * 0.72 };
  }
  return { x: f.x + dir * reach, y: f.y - d.height * 0.62 };
}

/** Draw one fighter. `time` is the global frame count (for idle bob / walk). */
export function drawFighter(ctx, f, time) {
  const d = f.def;
  const h = d.height;
  const w = d.width;
  const dir = f.facing;
  const crouch = f.state === 'crouch' || (f.state === 'attack' && f.move === 'low');
  // All of these are LOCAL coordinates: the context is translated to the feet.
  const hipY = -h * 0.42;
  const shoulderY = -h * 0.82;
  const headY = -h * 0.94;
  const bob = f.state === 'idle' ? Math.sin(time * 0.08 + f.side * 2) * 1.5 : 0;
  const walkSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 10 : 0;

  ctx.save();
  ctx.translate(f.x, f.y);

  // Ground shadow (never rotates with a KO fall).
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 2, w * 0.75, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // KO: the whole body falls flat on the ground, rotating about the feet,
  // away from the winner (opposite the loser's facing).
  if (f.state === 'ko') {
    const fall = Math.min(1, f.koFall / 18);
    ctx.rotate(-dir * fall * Math.PI * 0.48);
    ctx.translate(0, -h * 0.1);
  }

  // Kira's tail, behind the body.
  if (d.id === 'kira') {
    const wag = Math.sin(time * 0.12 + f.side * 3) * 6;
    ctx.strokeStyle = d.dark;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-dir * w * 0.3, -h * 0.45);
    ctx.quadraticCurveTo(-dir * (w * 0.9), -h * 0.55 + wag, -dir * (w * 0.7), -h * 0.78 + wag);
    ctx.stroke();
    ctx.fillStyle = d.accent;
    ctx.beginPath();
    ctx.arc(-dir * (w * 0.7), -h * 0.78 + wag, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Legs.
  const legLen = h * 0.42;
  const crouchDrop = crouch ? h * 0.14 : 0;
  const legSpread = crouch ? 16 : 10;
  const frontSwing = f.state === 'walk' ? walkSwing : (f.state === 'dash' ? 14 : 0);
  const backSwing = f.state === 'walk' ? -walkSwing : (f.state === 'dash' ? -12 : 0);
  const airTuck = f.state === 'jump' ? 12 : 0;
  if (f.state === 'attack' && f.move === 'low') {
    // Low kick: front leg stretched out low toward the foe.
    capsule(ctx, 0, -legLen * 0.4 + crouchDrop, -dir * 6, -legLen * 0.15, 13, d.dark);
    capsule(ctx, 0, -legLen * 0.4 + crouchDrop, dir * d.reach.low * 0.85, -legLen * 0.28, 13, d.color);
    ellipse(ctx, dir * d.reach.low * 0.85, -legLen * 0.28, 9, 8, d.dark);
  } else {
    capsule(ctx, 0, -legLen * 0.55 + crouchDrop, -dir * legSpread + backSwing, -2 - airTuck, 13, d.dark);
    capsule(ctx, 0, -legLen * 0.55 + crouchDrop, dir * legSpread + frontSwing, -2 - airTuck * 0.5, 13, d.color);
  }

  // Torso.
  const torsoTop = shoulderY + bob - crouchDrop * 0.6;
  const torsoBot = hipY + crouchDrop * 0.4;
  ctx.fillStyle = d.color;
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, torsoBot);
  ctx.lineTo(-w * 0.5, torsoTop + 8);
  ctx.quadraticCurveTo(0, torsoTop - 6, w * 0.5, torsoTop + 8);
  ctx.lineTo(w * 0.42, torsoBot);
  ctx.closePath();
  ctx.fill();
  // Belt / sash.
  ctx.fillStyle = d.accent;
  ctx.fillRect(-w * 0.46, torsoBot - 9, w * 0.92, 7);

  // Bram's rock shoulders; Kira's slim shoulders.
  if (d.id === 'bram') {
    ellipse(ctx, -dir * w * 0.42, torsoTop + 6, 15, 12, d.dark);
    ellipse(ctx, dir * w * 0.42, torsoTop + 6, 16, 13, '#5d6b78');
  }

  drawBody(ctx, f, d, h, w, dir, torsoTop, headY + bob - crouchDrop * 0.6, false);

  // Hit flash.
  if (f.flash > 0) {
    ctx.globalAlpha = Math.min(0.75, f.flash / 6);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.5, w * 0.7, h * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// Head, arms and attack poses, drawn in the fighter's local space (feet at 0,0).
function drawBody(ctx, f, d, h, w, dir, shoulderY, headY, lying) {
  const attacking = f.state === 'attack';
  const move = f.move;
  const phase = f.movePhase;
  const reach = attacking ? d.reach[move] ?? 60 : 0;
  const ext = attacking && phase !== 'startup' ? 1 : (attacking ? 0.25 : 0);
  const shoulderX = dir * w * 0.28;

  // Back arm.
  capsule(ctx, -dir * w * 0.2, shoulderY + 6, -dir * (w * 0.42), shoulderY + h * 0.22, 10, d.dark);

  // Front arm / attack limb.
  if (attacking && move === 'heavy') {
    // Overhead smash: arm raised, fist high, then sweeping down.
    const drop = phase === 'recover' ? 26 : (phase === 'active' ? 34 : 0);
    capsule(ctx, shoulderX, shoulderY + 4, dir * (w * 0.5), shoulderY - h * 0.34 + drop, 12, d.color);
    ellipse(ctx, dir * (w * 0.5), shoulderY - h * 0.34 + drop, 11, 10, d.dark);
    // Arc trail while swinging.
    if (phase === 'active') {
      ctx.strokeStyle = d.accent;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(dir * w * 0.3, shoulderY - h * 0.1, reach * 0.7, -1.2, 0.6);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  } else if (attacking && (move === 'jab' || move === 'air')) {
    const tipX = shoulderX + dir * (reach - w * 0.3) * ext;
    const tipY = shoulderY + 6 - (move === 'air' ? 8 : 0);
    capsule(ctx, shoulderX, shoulderY + 4, tipX, tipY, 11, d.color);
    ellipse(ctx, tipX, tipY, 10, 9, d.dark);
    ctx.fillStyle = d.accent;
    ctx.beginPath();
    ctx.arc(tipX, tipY, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.state === 'block' || f.blocking) {
    // Guard: both forearms up in front of the face.
    capsule(ctx, shoulderX, shoulderY + 4, dir * (w * 0.55), shoulderY - h * 0.08, 11, d.color);
    capsule(ctx, -dir * w * 0.2, shoulderY + 6, dir * (w * 0.4), shoulderY + h * 0.1, 10, d.dark);
  } else {
    // Idle / walk guard.
    const sway = f.state === 'walk' ? Math.sin(f.walkPhase) * 4 : Math.sin(performance.now() * 0.002 + f.side) * 1.5;
    capsule(ctx, shoulderX, shoulderY + 4, dir * (w * 0.5), shoulderY + h * 0.2 + sway, 10, d.color);
  }

  // Head.
  const hy = lying ? headY : headY;
  if (d.id === 'kira') {
    // Fox ears.
    ctx.fillStyle = d.dark;
    ctx.beginPath();
    ctx.moveTo(-dir * 4, hy - 6);
    ctx.lineTo(-dir * 12, hy - 26);
    ctx.lineTo(dir * 2, hy - 12);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(dir * 8, hy - 8);
    ctx.lineTo(dir * 16, hy - 26);
    ctx.lineTo(dir * 20, hy - 6);
    ctx.closePath();
    ctx.fill();
    // Headband with tails.
    ctx.strokeStyle = d.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-13, hy - 10);
    ctx.lineTo(13, hy - 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-10, hy - 10);
    ctx.quadraticCurveTo(-20, hy + 2, -16, hy + 14);
    ctx.stroke();
  } else {
    // Bram's heavy brow and rock crest.
    ctx.fillStyle = '#5d6b78';
    ctx.beginPath();
    ctx.moveTo(-14, hy - 8);
    ctx.lineTo(-8, hy - 26);
    ctx.lineTo(0, hy - 14);
    ctx.lineTo(8, hy - 26);
    ctx.lineTo(14, hy - 8);
    ctx.closePath();
    ctx.fill();
  }
  // Face.
  ellipse(ctx, dir * 2, hy, 14, 15, d.skin);
  // Eye: determined, looking at the foe.
  ctx.fillStyle = '#1c2733';
  ctx.beginPath();
  ctx.arc(dir * 8, hy - 2, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Brow line.
  ctx.strokeStyle = '#1c2733';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(dir * 3, hy - 7);
  ctx.lineTo(dir * 12, hy - 5);
  ctx.stroke();

  // Block shimmer.
  if ((f.state === 'block' || f.blocking) && !lying) {
    ctx.strokeStyle = 'rgba(155,232,216,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(dir * w * 0.55, shoulderY + h * 0.05, 26, -1.1, 1.1);
    ctx.stroke();
  }
}
