import { GAMEPAD } from './config.js';
import { setPadInUse } from './utils/prompts.js';

const HELD = ['left', 'right', 'thrust', 'fire'];

export class Input {
  // What the keyboard and the controller each hold; left / right / thrust / fire are either one's.
  #keys = { left: false, right: false, thrust: false, fire: false };
  #pad  = { left: false, right: false, thrust: false, fire: false };
  #buttons = {};              // action → down, at the last poll
  #tilted  = false;           // the stick was, at the last poll

  constructor() {
    this.left = false;
    this.right = false;
    this.thrust = false;
    this.fire = false;
    this.aim = null; // where the controller's stick points (rad), or null: steer() turns to face it
    this._fireKeys           = new Set(); // Space / Enter keys held: fire stays on while either is down
    this._firePressed        = false;
    this._upPressed          = false;
    this._downPressed        = false;
    this._leftPressed        = false;
    this._rightPressed       = false;
    this._devTogglePressed   = false;
    this._devWormholePressed = false;
    this._devCoinPressed     = false;
    this._devBucksPressed    = false;
    this._devSandboxPressed  = false;
    this._devUnlocksPressed  = false;
    this._devHelpPressed     = false;
    this._devBossPressed     = false;
    this._devJumpPressed     = false;
    this._pausePressed       = false;
    this.shift               = false;

    window.addEventListener('keydown', (e) => {
      setPadInUse(false);
      if (!e.repeat) this.#set(e.code, true);
    });
    window.addEventListener('keyup', (e) => this.#set(e.code, false));
    // The keyup of a key held while the window loses focus never arrives, so let go of them all.
    window.addEventListener('blur', () => this.#releaseAll());
  }

  consumeFire() {
    const pressed = this._firePressed;
    this._firePressed = false;
    return pressed;
  }

  consumeUp() {
    const pressed = this._upPressed;
    this._upPressed = false;
    return pressed;
  }

  consumeDown() {
    const pressed = this._downPressed;
    this._downPressed = false;
    return pressed;
  }

  consumeLeft() {
    const pressed = this._leftPressed;
    this._leftPressed = false;
    return pressed;
  }

  consumeRight() {
    const pressed = this._rightPressed;
    this._rightPressed = false;
    return pressed;
  }

  consumePause() {
    const pressed = this._pausePressed;
    this._pausePressed = false;
    return pressed;
  }

  consumeDevToggle() {
    const pressed = this._devTogglePressed;
    this._devTogglePressed = false;
    return pressed;
  }

  consumeDevWormhole() {
    const pressed = this._devWormholePressed;
    this._devWormholePressed = false;
    return pressed;
  }

  consumeDevCoin() {
    const pressed = this._devCoinPressed;
    this._devCoinPressed = false;
    return pressed;
  }

  consumeDevSandbox() {
    const pressed = this._devSandboxPressed;
    this._devSandboxPressed = false;
    return pressed;
  }

  consumeDevBoss() {
    const pressed = this._devBossPressed;
    this._devBossPressed = false;
    return pressed;
  }

  consumeDevJump() {
    const pressed = this._devJumpPressed;
    this._devJumpPressed = false;
    return pressed;
  }

  consumeDevHelp() {
    const pressed = this._devHelpPressed;
    this._devHelpPressed = false;
    return pressed;
  }

  consumeDevUnlocks() {
    const pressed = this._devUnlocksPressed;
    this._devUnlocksPressed = false;
    return pressed;
  }

  consumeDevNightmare() {
    const pressed = this._devNightmarePressed;
    this._devNightmarePressed = false;
    return pressed;
  }

  consumeDevBucks() {
    const pressed = this._devBucksPressed;
    this._devBucksPressed = false;
    return pressed;
  }

  // Read the controllers, once per frame: browsers send no events for their buttons.
  // flying:  the ship is under control. There B doesn't pause, and the stick aims instead of stepping.
  // focused: a page in the background still sees the controller, so ignore it there.
  poll({ flying = false, focused = true } = {}) {
    const pads = connectedPads();
    const was  = this.#buttons;
    const now  = {};
    for (const [action, indices] of Object.entries(GAMEPAD.buttons)) {
      now[action] = pads.some((p) => indices.some((i) => (p.buttons[i]?.value ?? 0) >= GAMEPAD.pressAt));
    }
    const { x, y, tilt } = furthestStick(pads);
    const wasTilted = this.#tilted;
    const tilted    = tilt >= (wasTilted ? GAMEPAD.stick.off : GAMEPAD.stick.on);
    // Kept even when ignored, so a button held as focus returns, or as the game pauses, isn't a press.
    this.#buttons = now;
    this.#tilted  = tilted;
    this.aim      = focused && tilted ? Math.atan2(y, x) : null;

    const on = {
      left:   focused && now.left,
      right:  focused && now.right,
      thrust: focused && (now.thrust || now.up),
      fire:   focused && now.fire,
    };
    if (HELD.some((k) => on[k] !== this.#pad[k])) {
      this.#pad = on;
      this.#merge();
    }
    if (!focused) return;

    const pressed = (action) => now[action] && !was[action];
    const pushed  = tilted && !wasTilted;
    if (pushed || Object.keys(now).some(pressed)) setPadInUse(true);

    if (pressed('fire'))  this._firePressed  = true;
    if (pressed('up'))    this._upPressed    = true;
    if (pressed('down'))  this._downPressed  = true;
    if (pressed('left'))  this._leftPressed  = true;
    if (pressed('right')) this._rightPressed = true;
    if (pressed('pause')) this._pausePressed = true;
    if (flying) {
      if (pressed('child')) this._downPressed = true;
      return;
    }
    if (pressed('back')) this._pausePressed = true;
    // One step per push of the stick, the way it leans most. It re-arms at the centre.
    if (!pushed) return;
    if (Math.abs(y) >= Math.abs(x)) {
      if (y < 0) this._upPressed = true; else this._downPressed = true;
    } else if (x < 0) this._leftPressed = true; else this._rightPressed = true;
  }

  #merge() {
    for (const k of HELD) this[k] = this.#keys[k] || this.#pad[k];
  }

  #releaseAll() {
    for (const k of HELD) this.#keys[k] = this.#pad[k] = false;
    this.#merge();
    this.aim   = null;
    this.shift = false;
    this._fireKeys.clear();
  }

  #set(code, value) {
    switch (code) {
      case 'ArrowLeft':
      case 'KeyA':
        this.#keys.left = value;
        if (value) this._leftPressed = true;
        break;
      case 'ArrowRight':
      case 'KeyD':
        this.#keys.right = value;
        if (value) this._rightPressed = true;
        break;
      case 'ArrowUp':
      case 'KeyW':
        this.#keys.thrust = value;
        if (value) this._upPressed = true;
        break;
      case 'ArrowDown':
      case 'KeyS':
        if (value) this._downPressed = true;
        break;
      case 'Space':
      case 'Enter':
      case 'NumpadEnter':
        // Enter does everything Space does: fire, select, continue.
        if (value) this._fireKeys.add(code); else this._fireKeys.delete(code);
        this.#keys.fire = this._fireKeys.size > 0;
        if (value) this._firePressed = true;
        break;
      case 'Escape':
      case 'KeyP':
        if (value) this._pausePressed = true;
        break;
      case 'F2':
        if (value) this._devTogglePressed = true;
        break;
      case 'KeyX': // not a flying key: Shift may be held for another cheat
        if (value && this.shift) this._devWormholePressed = true;
        break;
      case 'KeyG':
        if (value && this.shift) this._devCoinPressed = true;
        break;
      case 'KeyH':
        if (value && this.shift) this._devHelpPressed = true;
        break;
      case 'KeyU':
        if (value && this.shift) this._devUnlocksPressed = true;
        break;
      case 'KeyN':
        if (value && this.shift) this._devNightmarePressed = true;
        break;
      case 'KeyT':
        if (value && this.shift) this._devBucksPressed = true;
        break;
      case 'KeyK':
        if (value && this.shift) this._devBossPressed = true;
        break;
      case 'KeyJ':
        if (value && this.shift) this._devJumpPressed = true;
        break;
      case 'Digit0':
      case 'Numpad0':
        if (value && this.shift) this._devSandboxPressed = true;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.shift = value;
        break;
    }
    this.#merge();
  }
}

// Only the "standard" layout: on anything else the button numbers mean something different.
function connectedPads() {
  try {
    return [...(globalThis.navigator?.getGamepads?.() ?? [])].filter((p) => p?.connected && p.mapping === 'standard');
  } catch {
    return []; // an embedding page can forbid it, and then the call throws
  }
}

// The left stick of whichever pad has it tilted furthest.
function furthestStick(pads) {
  let best = { x: 0, y: 0, tilt: 0 };
  for (const { axes: [x = 0, y = 0] } of pads) {
    const tilt = Math.hypot(x, y);
    if (tilt > best.tilt) best = { x, y, tilt };
  }
  return best;
}
