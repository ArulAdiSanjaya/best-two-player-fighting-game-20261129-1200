// Keyboard + mouse input. Two players share one keyboard:
//   P1 — A/D move, W jump, S crouch, F jab, G heavy, H low kick, hold away to block
//   P2 — arrows move/jump/crouch, , jab, . heavy, / low kick, hold away to block
// Dash is a double-tap of a direction. Menus are clickable; Enter confirms,
// Esc pauses, M mutes.
export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS',
  jab: 'KeyF', heavy: 'KeyG', low: 'KeyH',
};
export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown',
  jab: 'Comma', heavy: 'Period', low: 'Slash',
};

export class Input {
  constructor() {
    this.down = new Set(); // currently held codes
    this.pressed = new Set(); // codes pressed since last consume (edge)
    this.mouse = { x: 0, y: 0, clicked: false };
    this._lastTap = {}; // code -> frame of last press, for double-tap dash
    this.frame = 0;
    this._onKeyDown = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Slash'].includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        this.down.add(e.code);
        this.pressed.add(e.code);
      }
    };
    this._onKeyUp = (e) => this.down.delete(e.code);
    this._onMouseMove = (e) => {
      const r = e.target.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (1280 / r.width);
      this.mouse.y = (e.clientY - r.top) * (720 / r.height);
    };
    this._onMouseDown = (e) => {
      this._onMouseMove(e);
      this.mouse.clicked = true;
    };
  }

  attach(canvas) {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
  }

  held(code) { return this.down.has(code); }
  wasPressed(code) { return this.pressed.has(code); }
  /** Consume the edge so a press fires once. */
  consume(code) { return this.pressed.delete(code); }
  clearPressed() { this.pressed.clear(); this.mouse.clicked = false; }
  consumeClick() { const c = this.mouse.clicked; this.mouse.clicked = false; return c; }

  /** True once when a direction key is double-tapped (within 14 frames). */
  doubleTapped(code) {
    if (!this.pressed.has(code)) return false;
    const last = this._lastTap[code] ?? -100;
    this._lastTap[code] = this.frame;
    return this.frame - last <= 14;
  }

  /** Per-player control state for one frame: -1/0/1 move, jump, crouch, attacks. */
  playerState(keys) {
    const left = this.held(keys.left);
    const right = this.held(keys.right);
    return {
      move: (right ? 1 : 0) - (left ? 1 : 0),
      jump: this.wasPressed(keys.up),
      crouch: this.held(keys.down),
      jab: this.wasPressed(keys.jab),
      heavy: this.wasPressed(keys.heavy),
      low: this.wasPressed(keys.low),
      dashLeft: this.doubleTapped(keys.left),
      dashRight: this.doubleTapped(keys.right),
      blockHeld: false, // resolved in world.js against facing
    };
  }
}
