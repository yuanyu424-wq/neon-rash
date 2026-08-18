import * as THREE from 'three'
import { Bike, BikeScheme } from './Bike'
import { COMBAT, DRIVE } from '../game/constants'
import { Input } from '../game/Input'
import { makeGlowTexture } from '../game/textures'

/** Animated energy chain whip that sweeps along one side of the bike. */
class Whip {
  readonly group = new THREE.Group()
  private active = false
  private t = 0
  private side = 1
  private line: THREE.Line
  private lineGeo: THREE.BufferGeometry
  private sprites: THREE.Sprite[] = []
  private points = new Float32Array(25 * 3)
  private spriteMats: THREE.SpriteMaterial[] = []

  constructor(color: number) {
    this.lineGeo = new THREE.BufferGeometry()
    this.lineGeo.setAttribute('position', new THREE.BufferAttribute(this.points, 3))
    this.line = new THREE.Line(
      this.lineGeo,
      new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
    const glowTex = makeGlowTexture()
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.SpriteMaterial({
        map: glowTex,
        color,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const s = new THREE.Sprite(mat)
      this.spriteMats.push(mat)
      this.sprites.push(s)
      this.group.add(s)
    }
    this.group.add(this.line)
    this.group.visible = false
  }

  start(side: number) {
    this.side = side
    this.active = true
    this.t = 0
    this.group.visible = true
  }

  get isActive() {
    return this.active
  }

  update(dt: number) {
    if (!this.active) return
    this.t += dt / 0.22
    if (this.t >= 1) {
      this.active = false
      this.group.visible = false
      return
    }
    const sweep = easeOutCubic(this.t)
    const z = THREE.MathUtils.lerp(-1.5, 1.6, sweep)
    const R = COMBAT.attackRange
    const hand = new THREE.Vector3(this.side * 0.55, 1.02, -0.15)
    const tip = new THREE.Vector3(this.side * R, 0.82, z)
    const ctrl = new THREE.Vector3(this.side * R * 0.72, 1.7, z * 0.5)

    const fade = 1 - this.t * 0.55
    const n = 24
    for (let i = 0; i <= n; i++) {
      const u = i / n
      const p = quadratic(hand, ctrl, tip, u)
      this.points[i * 3] = p.x
      this.points[i * 3 + 1] = p.y
      this.points[i * 3 + 2] = p.z
      if (i < this.sprites.length) {
        const sp = this.sprites[i]
        sp.position.copy(p)
        sp.scale.setScalar((1.5 - u * 1.0) * (0.7 + 0.5 * fade))
        this.spriteMats[i].opacity = fade * (0.5 + 0.5 * (1 - u))
      }
    }
    this.lineGeo.attributes.position.needsUpdate = true
    ;(this.line.material as THREE.LineBasicMaterial).opacity = fade
  }
}

export class PlayerBike extends Bike {
  nitro: number = DRIVE.nitroMax
  energy: number = 0
  private attackCd = 0
  private whip: Whip

  constructor(scheme: BikeScheme) {
    super(scheme, true)
    this.whip = new Whip(scheme.primary)
    this.group.add(this.whip.group)
    this.hp = this.maxHp = COMBAT.playerHp
  }

  get kmh(): number {
    return this.speed * 5.2
  }

  canAttack() {
    return this.attackCd <= 0
  }

  attack(side: number) {
    this.attackCd = COMBAT.attackCooldown
    this.whip.start(side)
  }

  gainEnergy(v: number) {
    this.energy = Math.min(COMBAT.shockwaveCost, this.energy + v)
  }

  get shockwaveReady() {
    return this.energy >= COMBAT.shockwaveCost
  }

  useShockwave() {
    this.energy = 0
  }

  update(dt: number, input: Input) {
    this.attackCd = Math.max(0, this.attackCd - dt)

    const usingNitro = input.wantsNitro && this.nitro > 0 && input.wantsThrottle
    const maxSpeed = DRIVE.maxSpeed * (usingNitro ? DRIVE.nitroMult : 1)

    if (input.wantsThrottle) {
      this.speed += DRIVE.accel * dt
    } else {
      this.speed -= DRIVE.naturalDrag * dt
    }
    if (input.wantsBrake) this.speed -= DRIVE.brake * dt
    this.speed = THREE.MathUtils.clamp(this.speed, 0, maxSpeed)

    if (usingNitro) this.nitro = Math.max(0, this.nitro - DRIVE.nitroDrain * dt)
    else this.nitro = Math.min(DRIVE.nitroMax, this.nitro + DRIVE.nitroRegen * dt)

    if (input.steer !== 0) {
      this.steerVel += input.steer * DRIVE.steerAccel * dt
    } else {
      this.steerVel *= Math.max(0, 1 - DRIVE.steerFriction * dt)
    }
    this.steerVel = THREE.MathUtils.clamp(this.steerVel, -DRIVE.steerMax, DRIVE.steerMax)

    super.step(dt)
    this.whip.update(dt)
  }
}

function quadratic(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, t: number) {
  const u = 1 - t
  const x = u * u * a.x + 2 * u * t * b.x + t * t * c.x
  const y = u * u * a.y + 2 * u * t * b.y + t * t * c.y
  const z = u * u * a.z + 2 * u * t * b.z + t * t * c.z
  return new THREE.Vector3(x, y, z)
}

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3)
}
