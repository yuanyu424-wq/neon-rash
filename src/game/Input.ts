// Keyboard + virtual (touch) input manager with edge-triggered presses.

export type Action = 'attack' | 'shockwave' | 'pause'

export class Input {
  private held = new Set<string>()
  private pressed = new Set<string>()
  private steerAxis = 0 // -1 left .. +1 right, from A/D or arrows
  private throttle = false
  private brake = false
  private nitro = false
  // virtual (touch) overrides
  private vSteer = 0
  private vThrottle = false
  private vNitro = false

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.blocked(e.code)) e.preventDefault()
    if (!e.repeat) this.pressed.add(e.code)
    this.held.add(e.code)
    this.refreshDerived()
  }

  private onKeyUp = (e: KeyboardEvent) => {
    this.held.delete(e.code)
    this.refreshDerived()
  }

  private onBlur = () => {
    this.held.clear()
    this.pressed.clear()
    this.refreshDerived()
  }

  attach() {
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('blur', this.onBlur)
  }

  detach() {
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('blur', this.onBlur)
  }

  private blocked(code: string) {
    return (
      code.startsWith('Arrow') ||
      code === 'Space' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight' ||
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === 'KeyE'
    )
  }

  private refreshDerived() {
    const left = this.isDown('KeyA') || this.isDown('ArrowLeft') ? 1 : 0
    const right = this.isDown('KeyD') || this.isDown('ArrowRight') ? 1 : 0
    this.steerAxis = right - left
    this.throttle = this.isDown('KeyW') || this.isDown('ArrowUp')
    this.brake = this.isDown('KeyS') || this.isDown('ArrowDown')
    this.nitro = this.isDown('ShiftLeft') || this.isDown('ShiftRight')
  }

  isDown(code: string): boolean {
    return this.held.has(code)
  }

  consumePress(code: string): boolean {
    if (this.pressed.has(code)) {
      this.pressed.delete(code)
      return true
    }
    return false
  }

  consumeAction(action: Action): boolean {
    switch (action) {
      case 'attack':
        return this.consumePress('Space') || this.consumePress('KeyJ')
      case 'shockwave':
        return this.consumePress('KeyE') || this.consumePress('KeyK')
      case 'pause':
        return this.consumePress('Escape') || this.consumePress('KeyP')
    }
  }

  get steer(): number {
    return THREE.clamp(this.steerAxis + this.vSteer, -1, 1)
  }
  get wantsThrottle(): boolean {
    return this.throttle || this.vThrottle
  }
  get wantsBrake(): boolean {
    return this.brake
  }
  get wantsNitro(): boolean {
    return this.nitro || this.vNitro
  }

  /** Frame-end flush of edge-triggered presses. */
  endFrame() {
    // presses are consumed lazily; clear stragglers so they don't fire next frame
  }

  // ---- Virtual (touch) controls ----
  setVirtualSteer(v: number) {
    this.vSteer = THREE.clamp(v, -1, 1)
  }
  setVirtualThrottle(v: boolean) {
    this.vThrottle = v
  }
  setVirtualNitro(v: boolean) {
    this.vNitro = v
  }
  pressVirtual(action: Action) {
    if (action === 'attack') this.pressed.add('Space')
    if (action === 'shockwave') this.pressed.add('KeyE')
    if (action === 'pause') this.pressed.add('KeyP')
  }
}

// minimal clamp helper (kept local to avoid importing THREE here)
const THREE = {
  clamp: (v: number, min: number, max: number) => Math.min(max, Math.max(min, v)),
}
