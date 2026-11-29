// EMBER CLASH — shared constants: stage, fighters, moves and timing.
// All timings are in frames at 60 fps. Damage is in health points (100 per round).
export const VIEW = { width: 1280, height: 720 };
export const GROUND_Y = 622;
export const STAGE = { left: 70, right: 1210 };
export const ROUND_TIME = 60; // seconds
export const ROUNDS_TO_WIN = 2;
export const STEP = 1 / 60;

// Move table: startup / active / recovery frames, damage, reach (px from fighter
// centre), knockback (px/frame), hit-stop and stun frames. Reach and recovery are
// what make the two fighters play differently: Kira is quick and short, Bram is
// slow, long and heavy.
export const MOVES = {
  jab:   { startup: 5,  active: 3,  recover: 9,  damage: 4,  reach: 0, knock: 2.5, hitstop: 4, hitstun: 12, blockstun: 8,  kind: 'punch' },
  heavy: { startup: 12, active: 4,  recover: 18, damage: 11, reach: 0, knock: 7,   hitstop: 8, hitstun: 22, blockstun: 16, kind: 'punch' },
  low:   { startup: 8,  active: 4,  recover: 13, damage: 7,  reach: 0, knock: 4.5, hitstop: 6, hitstun: 16, blockstun: 12, kind: 'kick' },
  air:   { startup: 5,  active: 99, recover: 10, damage: 8,  reach: 0, knock: 5,   hitstop: 6, hitstun: 16, blockstun: 12, kind: 'kick' },
};

// Fighter definitions. Kira, the ember fox, is fast with short reach; Bram, the
// stone guardian, is slow with long reach and heavy hits. Both are original
// characters drawn from canvas shapes.
export const FIGHTERS = {
  kira: {
    id: 'kira',
    name: 'KIRA',
    title: 'the Ember Fox',
    color: '#ff7a2f',
    dark: '#c94a12',
    accent: '#ffd23e',
    skin: '#ffb37a',
    height: 118,
    width: 50,
    speed: 5.4,
    jump: 13.8,
    reach: { jab: 78, heavy: 100, low: 86, air: 76 },
    damage: { jab: 4, heavy: 11, low: 7, air: 8 },
    dashSpeed: 11,
    dashFrames: 11,
  },
  bram: {
    id: 'bram',
    name: 'BRAM',
    title: 'the Stone Guardian',
    color: '#3fa7a0',
    dark: '#1f6f6a',
    accent: '#9be8d8',
    skin: '#8a97a3',
    height: 146,
    width: 68,
    speed: 3.5,
    jump: 11.6,
    reach: { jab: 94, heavy: 120, low: 102, air: 92 },
    damage: { jab: 6, heavy: 14, low: 9, air: 10 },
    dashSpeed: 9,
    dashFrames: 12,
  },
};

export const ARENA_NAME = 'Lantern Dojo';
