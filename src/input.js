export class Input {
  constructor() {
    this.left = false;
    this.right = false;
    this.thrust = false;
    this.fire = false;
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

    window.addEventListener('keydown', (e) => { if (!e.repeat) this.#set(e.code, true); });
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

  consumeDevBucks() {
    const pressed = this._devBucksPressed;
    this._devBucksPressed = false;
    return pressed;
  }

  #releaseAll() {
    this.left   = false;
    this.right  = false;
    this.thrust = false;
    this.fire   = false;
    this.shift  = false;
    this._fireKeys.clear();
  }

  #set(code, value) {
    switch (code) {
      case 'ArrowLeft':
      case 'KeyA':
        this.left = value;
        if (value) this._leftPressed = true;
        break;
      case 'ArrowRight':
      case 'KeyD':
        this.right = value;
        if (value) this._rightPressed = true;
        break;
      case 'ArrowUp':
      case 'KeyW':
        this.thrust = value;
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
        this.fire = this._fireKeys.size > 0;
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
  }
}
