// EMBER CLASH world: the match state machine, physics, combat resolution,
// particles, screen shake, hit-stop, KO slow-mo and the CPU opponent.
// Screens: title | intro | fight | roundEnd | matchEnd. Pause overlays fight.
import { FIGHTERS, GROUND_Y, MOVES, ROUND_TIME, ROUNDS_TO_WIN, STAGE, STEP } from './config.js';
import { makeFighter, attackTip } from './fighters.js';
import { liveRng } from './rng.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_INTRO = 'intro';
export const SCREEN_FIGHT = 'fight';
export const SCREEN_ROUND_END = 'roundEnd';
export const SCREEN_MATCH_END = 'matchEnd';

export class World {
  constructor(rng = null) {
    this.rng = rng || liveRng();
    this.mode = 'versus'; // 'versus' | 'cpu'
    this.screen = SCREEN_TITLE;
    this.frame = 0;
    this.round = 1;
    this.timer = ROUND_TIME;
    this.timerFrames = 0;
    this.p1 = makeFighter('kira', 0, 380);
    this.p2 = makeFighter('bram', 1, 900);
    this.particles = [];
    this.shake = 0;
    this.hitstop = 0;
    this.slowmo = 0; // frames of KO slow motion remaining
    this.banner = null; // { text, sub, frames, color }
    this.winner = null; // fighter that won the current round
    this.matchWinner = null;
    this.lastCombo = null; // { fighter, hits, frames } shown on screen
    this.aiTimer = 0;
    this.aiPlan = null;
    this.paused = false;
    this.menuIndex = 0; // 0 = 2 players, 1 = vs CPU
    this.time = 0;
  }

  reset() {
    const mode = this.mode;
    const rng = this.rng;
    const fresh = new World(rng);
    Object.assign(this, fresh);
    this.mode = mode;
    this.rng = rng;
  }

  startMatch(mode) {
    this.mode = mode;
    this.screen = SCREEN_INTRO;
    this.round = 1;
    this.p1.roundsWon = 0;
    this.p2.roundsWon = 0;
    this.startRound();
  }

  startRound() {
    this.p1 = makeFighter('kira', 0, 380);
    this.p2 = makeFighter('bram', 1, 900);
    this.p1.roundsWon = this.p1.roundsWon; // keep (reassigned below)
    this.timer = ROUND_TIME;
    this.timerFrames = 0;
    this.particles = [];
    this.hitstop = 0;
    this.slowmo = 0;
    this.winner = null;
    this.lastCombo = null;
    this.screen = SCREEN_INTRO;
    this.banner = { text: `ROUND ${this.round}`, sub: this.mode === 'cpu' ? 'KIRA vs BRAM — CPU' : 'KIRA vs BRAM', frames: 70, color: '#ffd23e' };
    this.frame = 0;
  }

  // Keep round wins across startRound's fresh fighters.
  _preserveWins() {
    const w1 = this.p1.roundsWon;
    const w2 = this.p2.roundsWon;
    return [w1, w2];
  }

  beginRoundWithWins(w1, w2) {
    this.startRound();
    this.p1.roundsWon = w1;
    this.p2.roundsWon = w2;
  }

  other(f) { return f === this.p1 ? this.p2 : this.p1; }

  /** One fixed 60 Hz step. `in1`/`in2` are per-player control states. */
  step(in1, in2) {
    this.frame += 1;
    this.time = this.frame / 60;
    if (this.paused) return;
    if (this.hitstop > 0) { this.hitstop -= 1; this._updateParticles(); return; }
    const slow = this.slowmo > 0;
    if (slow) this.slowmo -= 1;

    if (this.screen === SCREEN_INTRO) {
      if (this.banner) this.banner.frames -= 1;
      if (this.frame >= 78) {
        this.screen = SCREEN_FIGHT;
        this.banner = { text: 'FIGHT!', sub: '', frames: 34, color: '#ff5a3c' };
        this.onBell && this.onBell();
      }
      this._updateParticles();
      return;
    }
    if (this.screen === SCREEN_ROUND_END || this.screen === SCREEN_MATCH_END) {
      if (this.banner) this.banner.frames -= 1;
      // KO slow-mo: the loser falls at half speed while slowmo lasts.
      if (this.slowmo > 0) {
        if (this.frame % 2 === 0) this._updateFightersPhysicsOnly();
      } else {
        this._updateFightersPhysicsOnly();
      }
      this._updateParticles();
      if (this.screen === SCREEN_ROUND_END && this.banner && this.banner.frames <= 0 && this.frame > this._roundEndAt + 40) {
        this._advanceAfterRound();
      }
      return;
    }
    if (this.screen !== SCREEN_FIGHT) { this._updateParticles(); return; }

    // Timer.
    this.timerFrames += 1;
    if (this.timerFrames >= 60) {
      this.timerFrames = 0;
      this.timer -= 1;
      if (this.timer <= 0) { this._endRound(null); return; }
    }

    const steps = slow ? 1 : 1;
    for (let s = 0; s < steps; s += 1) {
      this._stepFighter(this.p1, in1, this.p2);
      this._stepFighter(this.p2, this.mode === 'cpu' ? this._cpuInput(this.p2, this.p1) : in2, this.p1);
      this._separateFighters();
      this._resolveHits();
    }
    this._updateParticles();
    if (this.shake > 0) this.shake -= 1;
    if (this.lastCombo) {
      this.lastCombo.frames -= 1;
      if (this.lastCombo.frames <= 0) this.lastCombo = null;
    }
    for (const f of [this.p1, this.p2]) {
      if (f.flash > 0) f.flash -= 1;
      if (f.comboTimer > 0) { f.comboTimer -= 1; if (f.comboTimer === 0) f.combo = 0; }
    }
  }

  _stepFighter(f, input, foe) {
    const d = f.def;
    f.stateFrame += 1;
    const dirToFoe = foe.x >= f.x ? 1 : -1;
    if (f.onGround) f.facing = dirToFoe;

    // Blocking: hold away from the foe while standing and not attacking.
    f.blocking = false;
    if (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch') {
      const away = -dirToFoe;
      if (input.move === away && f.onGround) {
        f.blocking = true;
        f.state = 'block';
        f.stateFrame = 0;
      }
    }
    if (f.state === 'block' && !(input.move === -dirToFoe)) {
      f.state = 'idle';
      f.stateFrame = 0;
      f.blocking = false;
    }

    switch (f.state) {
      case 'idle':
      case 'walk': {
        if (input.jump && f.onGround) {
          f.vy = -d.jump; f.onGround = false; f.state = 'jump'; f.stateFrame = 0;
          this._dust(f.x, GROUND_Y, 5);
          this.onJump && this.onJump();
          break;
        }
        if (input.crouch && f.onGround) { f.state = 'crouch'; f.stateFrame = 0; break; }
        if (input.dashLeft || input.dashRight) {
          const dir = input.dashLeft ? -1 : 1;
          f.state = 'dash'; f.stateFrame = 0; f.vx = dir * d.dashSpeed;
          this._dust(f.x, GROUND_Y, 6);
          this.onDash && this.onDash();
          break;
        }
        const atk = input.jab ? 'jab' : input.heavy ? 'heavy' : input.low ? 'low' : null;
        if (atk) { this._startAttack(f, atk); break; }
        if (input.move !== 0) {
          f.state = 'walk';
          f.vx = input.move * d.speed;
          f.walkPhase += 0.22;
        } else {
          f.state = 'idle';
          f.vx = 0;
        }
        break;
      }
      case 'crouch': {
        f.vx = 0;
        if (!input.crouch) { f.state = 'idle'; f.stateFrame = 0; break; }
        const atk = input.jab ? 'jab' : input.heavy ? 'heavy' : input.low ? 'low' : null;
        if (atk) { this._startAttack(f, atk); break; }
        break;
      }
      case 'dash': {
        if (f.stateFrame >= d.dashFrames) { f.state = 'idle'; f.stateFrame = 0; f.vx = 0; }
        break;
      }
      case 'jump': {
        const atk = input.jab || input.heavy || input.low;
        if (atk && !f.move) { this._startAttack(f, 'air'); }
        if (input.move !== 0) f.vx = input.move * d.speed * 0.85;
        break;
      }
      case 'attack': {
        const m = MOVES[f.move];
        f.moveFrame += 1;
        const total = m.startup + m.active + m.recover;
        f.movePhase = f.moveFrame <= m.startup ? 'startup' : f.moveFrame <= m.startup + m.active ? 'active' : 'recover';
        if (f.moveFrame >= total) {
          f.state = f.onGround ? 'idle' : 'jump';
          f.stateFrame = 0;
          f.move = null;
          f.movePhase = 'none';
          f.vx = 0;
        }
        break;
      }
      case 'hit':
      case 'blockstun': {
        const stun = f.state === 'hit' ? f._stunFrames : f._blockFrames;
        if (f.stateFrame >= stun) { f.state = 'idle'; f.stateFrame = 0; f.vx = 0; }
        break;
      }
      case 'ko':
      case 'win': {
        if (f.state === 'ko') f.koFall += 1;
        f.vx = 0;
        break;
      }
      default:
        break;
    }

    // Gravity and ground.
    if (!f.onGround) {
      f.vy += 0.7;
      f.y += f.vy;
      if (f.y >= GROUND_Y) {
        f.y = GROUND_Y;
        f.vy = 0;
        f.onGround = true;
        if (f.state === 'jump') { f.state = 'idle'; f.stateFrame = 0; }
        if (f.state === 'attack' && f.move === 'air') {
          f.state = 'idle'; f.stateFrame = 0; f.move = null; f.movePhase = 'none';
        }
        this._dust(f.x, GROUND_Y, 4);
      }
    }
    f.x += f.vx;
    // Friction / knockback decay.
    if (f.state === 'hit' || f.state === 'blockstun') f.vx *= 0.86;
    f.x = Math.max(STAGE.left, Math.min(STAGE.right, f.x));
  }

  _updateFightersPhysicsOnly() {
    for (const f of [this.p1, this.p2]) {
      if (f.state === 'ko') f.koFall += 1;
      f.x += f.vx;
      f.vx *= 0.9;
      f.x = Math.max(STAGE.left, Math.min(STAGE.right, f.x));
      if (f.flash > 0) f.flash -= 1;
    }
  }

  _startAttack(f, move) {
    const m = MOVES[move];
    f.state = 'attack';
    f.stateFrame = 0;
    f.move = move;
    f.movePhase = 'startup';
    f.moveFrame = 0;
    f.hasHit = false;
    f.vx = move === 'heavy' ? f.facing * 1.2 : 0;
    this.onSwing && this.onSwing();
  }

  _separateFighters() {
    const a = this.p1;
    const b = this.p2;
    const min = (a.def.width + b.def.width) * 0.55;
    const dx = b.x - a.x;
    if (Math.abs(dx) < min) {
      const push = (min - Math.abs(dx)) / 2;
      const sign = dx >= 0 ? 1 : -1;
      a.x = Math.max(STAGE.left, a.x - push * sign);
      b.x = Math.min(STAGE.right, b.x + push * sign);
    }
  }

  _resolveHits() {
    for (const [att, def] of [[this.p1, this.p2], [this.p2, this.p1]]) {
      if (att.state !== 'attack' || att.movePhase !== 'active' || att.hasHit) continue;
      if (def.state === 'ko') continue;
      const m = MOVES[att.move];
      const reach = att.def.reach[att.move];
      const gap = Math.abs(def.x - att.x);
      const facingRight = (def.x - att.x) * att.facing > 0;
      const verticalOk = att.move === 'air' ? true : Math.abs(def.y - att.y) < 90;
      if (!facingRight || gap > reach + def.def.width * 0.4 || !verticalOk) continue;
      att.hasHit = true;
      const dmg = att.def.damage[att.move];
      const blocked = def.blocking || def.state === 'block';
      const tip = attackTip(att);
      if (blocked) {
        def.hp = Math.max(0, def.hp - Math.ceil(dmg * 0.15));
        def.state = 'blockstun';
        def.stateFrame = 0;
        def._blockFrames = m.blockstun;
        def.vx = att.facing * m.knock * 0.4;
        this.hitstop = 2;
        this._sparks(tip.x, tip.y - 10, '#9be8d8', 6);
        this.onBlock && this.onBlock();
      } else {
        def.hp = Math.max(0, def.hp - dmg);
        def.state = 'hit';
        def.stateFrame = 0;
        def._stunFrames = m.hitstun;
        def.vx = att.facing * m.knock;
        def.flash = 7;
        att.combo += 1;
        att.comboTimer = 45;
        if (att.combo >= 2) this.lastCombo = { fighter: att, hits: att.combo, frames: 50 };
        this.hitstop = m.hitstop;
        this.shake = att.move === 'heavy' ? 9 : 4;
        this._sparks(tip.x, tip.y - 10, att.move === 'heavy' ? '#ffd23e' : '#ffffff', att.move === 'heavy' ? 16 : 9);
        this._dust(def.x, GROUND_Y, 4);
        this.onHit && this.onHit(att.move === 'heavy');
        if (def.hp <= 0) this._endRound(att);
      }
    }
  }

  _endRound(winner) {
    // winner null => timeout: higher HP wins, equal HP is a draw (replay the round).
    if (winner === null) {
      if (this.p1.hp === this.p2.hp) {
        this.banner = { text: 'DRAW', sub: 'Round replayed', frames: 90, color: '#e8e8e8' };
        this.screen = SCREEN_ROUND_END;
        this._roundEndAt = this.frame;
        this.winner = null;
        this._replayDraw = true;
        return;
      }
      winner = this.p1.hp > this.p2.hp ? this.p1 : this.p2;
    }
    const loser = this.other(winner);
    winner.roundsWon += 1;
    winner.state = 'win';
    winner.stateFrame = 0;
    loser.state = 'ko';
    loser.stateFrame = 0;
    loser.koFall = 0;
    loser.vx = winner.facing * 4;
    this.winner = winner;
    this.slowmo = 42;
    this.shake = 12;
    this._sparks(loser.x, loser.y - 70, '#ffd23e', 26);
    this.onKo && this.onKo();
    const matchOver = winner.roundsWon >= ROUNDS_TO_WIN;
    this.screen = matchOver ? SCREEN_MATCH_END : SCREEN_ROUND_END;
    this.banner = matchOver
      ? { text: `${winner.def.name} WINS!`, sub: 'Match over — press Enter for a rematch', frames: 9999, color: winner.def.color }
      : { text: 'K.O.!', sub: `${winner.def.name} takes round ${this.round}`, frames: 110, color: '#ff5a3c' };
    if (matchOver) {
      this.matchWinner = winner;
      this.onWin && this.onWin();
    }
    this._roundEndAt = this.frame;
    this._replayDraw = false;
  }

  _advanceAfterRound() {
    if (this._replayDraw) {
      const [w1, w2] = this._preserveWins();
      this.beginRoundWithWins(w1, w2);
      return;
    }
    if (this.matchWinner) return;
    const [w1, w2] = this._preserveWins();
    this.round += 1;
    this.beginRoundWithWins(w1, w2);
  }

  // ---- CPU opponent: a simple readable AI (approach, strike in range, guard) ----
  _cpuInput(me, foe) {
    const input = { move: 0, jump: false, crouch: false, jab: false, heavy: false, low: false, dashLeft: false, dashRight: false };
    this.aiTimer -= 1;
    if (this.aiTimer <= 0) {
      this.aiTimer = 10 + Math.floor(this.rng() * 8);
      const gap = Math.abs(foe.x - me.x);
      const dir = foe.x > me.x ? 1 : -1;
      const r = this.rng();
      const foeAttacking = foe.state === 'attack' && foe.movePhase !== 'recover';
      if (foeAttacking && gap < 150 && r < 0.45) {
        this.aiPlan = { kind: 'block', dir: -dir, frames: 14 };
      } else if (gap > me.def.reach.heavy + 10) {
        this.aiPlan = r < 0.12 ? { kind: 'jumpin', dir, frames: 30 } : { kind: 'approach', dir, frames: 24 };
      } else if (gap < 60 && r < 0.3) {
        this.aiPlan = { kind: 'retreat', dir: -dir, frames: 16 };
      } else if (r < 0.55) {
        this.aiPlan = { kind: 'attack', move: r < 0.3 ? 'heavy' : (r < 0.65 ? 'jab' : 'low'), frames: 1 };
      } else {
        this.aiPlan = { kind: 'approach', dir, frames: 12 };
      }
    }
    const p = this.aiPlan;
    if (!p) return input;
    p.frames -= 1;
    if (p.kind === 'approach' || p.kind === 'retreat') input.move = p.dir;
    if (p.kind === 'block') input.move = p.dir;
    if (p.kind === 'jumpin') { input.move = p.dir; if (p.frames === 29) input.jump = true; if (p.frames < 12 && me.onGround === false) input.low = true; }
    if (p.kind === 'attack') {
      if (p.move === 'jab') input.jab = true;
      if (p.move === 'heavy') input.heavy = true;
      if (p.move === 'low') input.low = true;
      this.aiPlan = null;
    }
    if (p.frames <= 0) this.aiPlan = null;
    return input;
  }

  // ---- particles ----
  _sparks(x, y, color, n) {
    for (let i = 0; i < n; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const sp = 2 + this.rng() * 5;
      this.particles.push({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, life: 14 + this.rng() * 10, max: 24, color, size: 2 + this.rng() * 3 });
    }
  }
  _dust(x, y, n) {
    for (let i = 0; i < n; i += 1) {
      this.particles.push({ kind: 'dust', x: x + (this.rng() - 0.5) * 40, y: y - 2, vx: (this.rng() - 0.5) * 2, vy: -0.5 - this.rng(), life: 18 + this.rng() * 10, max: 28, color: '#c9b18c', size: 3 + this.rng() * 4 });
    }
  }
  _updateParticles() {
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.kind === 'spark' ? 0.25 : -0.02;
      p.life -= 1;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }
}
