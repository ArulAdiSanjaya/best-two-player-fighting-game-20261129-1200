// All drawing: the Lantern Dojo stage, HUD (health bars, timer, round pips),
// fighters, particles, banners and the title / pause / match-end screens.
import { ARENA_NAME, GROUND_Y, ROUNDS_TO_WIN, VIEW } from './config.js';
import { drawFighter } from './fighters.js';
import { SCREEN_FIGHT, SCREEN_INTRO, SCREEN_MATCH_END, SCREEN_ROUND_END, SCREEN_TITLE } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(ctx, time) {
  // Night sky.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#1a2340');
  sky.addColorStop(0.55, '#3a2b52');
  sky.addColorStop(0.8, '#6b3a4e');
  sky.addColorStop(1, '#2a1a2e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Moon and stars.
  ctx.fillStyle = '#f5e9c8';
  ctx.beginPath();
  ctx.arc(1120, 190, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(245,233,200,0.25)';
  ctx.beginPath();
  ctx.arc(1120, 190, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 40; i += 1) {
    const sx = (i * 317) % 1280;
    const sy = (i * 173) % 260;
    ctx.fillRect(sx, sy, 2, 2);
  }
  // Mountains.
  ctx.fillStyle = '#241d3a';
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.lineTo(180, 330);
  ctx.lineTo(340, 460);
  ctx.lineTo(520, 350);
  ctx.lineTo(700, 470);
  ctx.lineTo(900, 340);
  ctx.lineTo(1100, 460);
  ctx.lineTo(1280, 360);
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();
  // Dojo silhouette.
  ctx.fillStyle = '#1c1426';
  ctx.fillRect(80, 380, 220, 240);
  ctx.beginPath();
  ctx.moveTo(60, 385);
  ctx.lineTo(190, 320);
  ctx.lineTo(320, 385);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(980, 390, 220, 230);
  ctx.beginPath();
  ctx.moveTo(960, 395);
  ctx.lineTo(1090, 330);
  ctx.lineTo(1220, 395);
  ctx.closePath();
  ctx.fill();
  // Paper lanterns, gently swaying, warm glow.
  for (const [lx, ly, s] of [[420, 300, 1], [640, 260, 1.25], [860, 300, 1]]) {
    const sway = Math.sin(time * 0.9 + lx) * 4;
    ctx.strokeStyle = '#0e0a14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx + sway, ly - 70 * s);
    ctx.lineTo(lx + sway, ly - 18 * s);
    ctx.stroke();
    const glow = ctx.createRadialGradient(lx + sway, ly, 4, lx + sway, ly, 70 * s);
    glow.addColorStop(0, 'rgba(255,190,90,0.5)');
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx + sway - 70 * s, ly - 70 * s, 140 * s, 140 * s);
    ctx.fillStyle = '#ff9d3c';
    ctx.beginPath();
    ctx.ellipse(lx + sway, ly, 20 * s, 26 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.ellipse(lx + sway, ly, 12 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a2d12';
    ctx.fillRect(lx + sway - 8 * s, ly - 30 * s, 16 * s, 6 * s);
    ctx.fillRect(lx + sway - 8 * s, ly + 24 * s, 16 * s, 6 * s);
  }
  // Wooden floor.
  ctx.fillStyle = '#5a3a26';
  ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
  ctx.fillStyle = '#6d472f';
  for (let x = 0; x < VIEW.width; x += 90) ctx.fillRect(x, GROUND_Y, 4, VIEW.height - GROUND_Y);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(0, GROUND_Y, VIEW.width, 6);
  // Centre emblem on the floor.
  ctx.strokeStyle = 'rgba(255,210,62,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(640, GROUND_Y + 46, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(640, GROUND_Y + 46, 20, 0, Math.PI * 2);
  ctx.stroke();
}

function drawHealthBar(ctx, x, y, w, fighter, flip) {
  const frac = Math.max(0, fighter.hp / 100);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 3, y - 3, w + 6, 26, 6);
  ctx.fill();
  ctx.fillStyle = '#3a0d0d';
  ctx.fillRect(x, y, w, 20);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  if (flip) { grad.addColorStop(0, '#ff5a3c'); grad.addColorStop(1, '#ffd23e'); }
  else { grad.addColorStop(0, '#ffd23e'); grad.addColorStop(1, '#ff5a3c'); }
  ctx.fillStyle = grad;
  const bw = w * frac;
  if (flip) ctx.fillRect(x + w - bw, y, bw, 20);
  else ctx.fillRect(x, y, bw, 20);
  // Damage ghost (recent loss) — simple: white tick at the lost edge.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, 20);
  // Name + pips.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = flip ? 'right' : 'left';
  ctx.fillText(`${fighter.def.name} — ${fighter.def.title}`, flip ? x + w : x, y + 44);
  for (let i = 0; i < ROUNDS_TO_WIN; i += 1) {
    const px = flip ? x + w - i * 26 - 12 : x + i * 26;
    ctx.beginPath();
    ctx.arc(px, y + 62, 8, 0, Math.PI * 2);
    ctx.fillStyle = i < fighter.roundsWon ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.stroke();
  }
}

function drawHUD(ctx, world) {
  drawHealthBar(ctx, 40, 26, 480, world.p1, false);
  drawHealthBar(ctx, 760, 26, 480, world.p2, true);
  // Timer.
  ctx.fillStyle = '#101018';
  ctx.beginPath();
  ctx.arc(640, 44, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = world.timer <= 10 ? '#ff5a3c' : '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.max(0, world.timer)), 640, 46);
  ctx.textBaseline = 'alphabetic';
  // Round label.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`ROUND ${world.round}  ·  ${world.mode === 'cpu' ? 'VS CPU' : '2 PLAYERS'}  ·  ${ARENA_NAME}`, 640, 96);
  // Combo callout.
  if (world.lastCombo) {
    const c = world.lastCombo;
    const x = c.fighter === world.p1 ? 180 : 1100;
    ctx.save();
    ctx.globalAlpha = Math.min(1, c.frames / 20);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${c.hits} HITS!`, x, 170);
    ctx.restore();
  }
}

function drawBanner(ctx, banner) {
  if (!banner || banner.frames <= 0) return;
  const alpha = banner.frames < 15 ? banner.frames / 15 : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 250, VIEW.width, 150);
  ctx.fillStyle = banner.color;
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillText(banner.text, 640, 330);
  ctx.shadowBlur = 0;
  if (banner.sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(banner.sub, 640, 372);
  }
  ctx.restore();
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawControlsFooter(ctx) {
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(0, VIEW.height - 34, VIEW.width, 34);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    'P1: A/D move · W jump · S crouch · F jab · G heavy · H low kick · hold away to block · double-tap dash    |    ' +
    'P2: arrows · , jab · . heavy · / low kick    |    Esc pause · M mute',
    640, VIEW.height - 12,
  );
}

function drawButton(ctx, x, y, w, h, label, sub, hovered, selected) {
  ctx.fillStyle = selected ? '#ffd23e' : hovered ? '#3a2b52' : 'rgba(16,16,24,0.85)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = selected ? '#ff7a2f' : '#ffd23e';
  ctx.lineWidth = selected ? 4 : 2;
  ctx.stroke();
  ctx.fillStyle = selected ? '#1c2733' : '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + 38);
  if (sub) {
    ctx.fillStyle = selected ? '#1c2733' : 'rgba(255,255,255,0.8)';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(sub, x + w / 2, y + 64);
  }
}

export function buttonRects() {
  return {
    versus: { x: 340, y: 430, w: 280, h: 84 },
    cpu: { x: 660, y: 430, w: 280, h: 84 },
    rematch: { x: 490, y: 470, w: 300, h: 70 },
    menu: { x: 490, y: 556, w: 300, h: 56 },
  };
}

function inside(mx, my, r) { return mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h; }
export function hitButton(mx, my) {
  const b = buttonRects();
  if (inside(mx, my, b.versus)) return 'versus';
  if (inside(mx, my, b.cpu)) return 'cpu';
  if (inside(mx, my, b.rematch)) return 'rematch';
  if (inside(mx, my, b.menu)) return 'menu';
  return null;
}

export function draw(ctx, world, input) {
  const time = world.frame / 60;
  ctx.save();
  if (world.shake > 0) {
    const s = world.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawBackground(ctx, time);
  drawParticles(ctx, world);

  if (world.screen === SCREEN_TITLE) {
    // Idle fighters facing each other behind the title.
    drawFighter(ctx, world.p1, world.frame);
    drawFighter(ctx, world.p2, world.frame);
    ctx.fillStyle = 'rgba(10,10,18,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 92px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 24;
    ctx.fillText('EMBER CLASH', 640, 190);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('A two-player fighting game in the Lantern Dojo', 640, 240);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText('KIRA the Ember Fox  vs  BRAM the Stone Guardian — best of 3 rounds, 60 seconds a round.', 640, 300);
    ctx.fillText('First to land clean reads wins. Block by holding away from your foe.', 640, 330);
    const b = buttonRects();
    const hov = hitButton(input.mouse.x, input.mouse.y);
    drawButton(ctx, b.versus.x, b.versus.y, b.versus.w, b.versus.h, '2 PLAYERS', 'press 1 · local versus', hov === 'versus', world.menuIndex === 0);
    drawButton(ctx, b.cpu.x, b.cpu.y, b.cpu.w, b.cpu.h, 'VS CPU', 'press 2 · solo practice', hov === 'cpu', world.menuIndex === 1);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('P1: A/D move · W jump · S crouch · F jab · G heavy · H low kick      P2: arrows · , jab · . heavy · / low kick', 640, 556);
    ctx.fillText('Double-tap a direction to dash. Esc pauses, M mutes. Click a button or press 1 / 2 to start.', 640, 584);
    ctx.fillText('An original game — original characters, art and sounds. No network, no files beyond this page.', 640, 640);
    ctx.restore();
    return;
  }

  drawFighter(ctx, world.p2, world.frame);
  drawFighter(ctx, world.p1, world.frame);
  drawParticles(ctx, world);
  drawHUD(ctx, world);
  drawBanner(ctx, world.banner);

  if (world.screen === SCREEN_MATCH_END && world.matchWinner) {
    ctx.fillStyle = 'rgba(10,10,18,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = world.matchWinner.def.color;
    ctx.font = 'bold 76px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 20;
    ctx.fillText(`${world.matchWinner.def.name} WINS THE MATCH!`, 640, 300);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`${world.p1.roundsWon} — ${world.p2.roundsWon}  ·  ${world.mode === 'cpu' ? 'vs CPU' : '2 players'}`, 640, 350);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Press Enter or click Rematch to fight again.', 640, 392);
    const b = buttonRects();
    const hov = hitButton(input.mouse.x, input.mouse.y);
    drawButton(ctx, b.rematch.x, b.rematch.y, b.rematch.w, b.rematch.h, 'REMATCH', 'Enter', hov === 'rematch', false);
    drawButton(ctx, b.menu.x, b.menu.y, b.menu.w, b.menu.h, 'MAIN MENU', 'Esc', hov === 'menu', false);
  }

  if (world.screen === SCREEN_FIGHT || world.screen === SCREEN_INTRO || world.screen === SCREEN_ROUND_END) {
    drawControlsFooter(ctx);
  }

  if (world.paused) {
    ctx.fillStyle = 'rgba(10,10,18,0.65)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('PAUSED', 640, 330);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Esc to resume · M to mute · R to restart the match', 640, 380);
  }
  ctx.restore();
}
