import * as THREE from 'three'
import { COLORS, COMBAT, DRIVE, WORLD } from '../game/constants'

export interface BikeScheme {
  primary: number
  secondary: number
}

export interface BikeRefs {
  frontSpin: THREE.Group
  rearSpin: THREE.Group
  armR: THREE.Group
  armL: THREE.Group
  underglow: THREE.Mesh
  visor: THREE.Mesh
  trim: THREE.Mesh[]
}

function metal(color: number) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.85 })
}

function glow(color: number, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, blending: THREE.AdditiveBlending, depthWrite: false })
}

function buildBike(scheme: BikeScheme, isPlayer: boolean) {
  const group = new THREE.Group()
  const { primary, secondary } = scheme
  const bodyColor = isPlayer ? 0x0d1420 : 0x120d1a

  const body = new THREE.Group()

  // chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.4, 2.7), metal(bodyColor))
  chassis.position.y = 0.62
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 8), metal(bodyColor))
  nose.rotation.x = -Math.PI / 2
  nose.position.set(0, 0.72, -1.85)
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), glow(primary))
  noseTip.position.set(0, 0.72, -2.55)
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, 0.7), metal(bodyColor))
  tail.position.set(0, 0.74, 1.6)
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.9), metal(0x0a0e18))
  seat.position.set(0, 0.96, 0.35)
  body.add(chassis, nose, noseTip, tail, seat)

  // neon trim
  const trimMat = glow(primary)
  const trim: THREE.Mesh[] = []
  for (const s of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, 2.5), trimMat)
    strip.position.set(s * 0.33, 0.62, -0.1)
    body.add(strip)
    trim.push(strip)
  }
  // headlight
  const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.04), glow(0xffffff))
  headlight.position.set(0, 0.72, -1.95)
  body.add(headlight)

  // engine
  const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.7, 10), metal(bodyColor))
  engine.position.set(0, 0.55, 0.9)
  const engineCore = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.74, 10), glow(secondary))
  engineCore.position.set(0, 0.55, 0.9)
  body.add(engine, engineCore)

  // wheels
  const frontWheel = buildWheel(0.42, 0.14, primary)
  frontWheel.wheel.position.set(0, 0.42, -1.35)
  const rearWheel = buildWheel(0.46, 0.15, secondary)
  rearWheel.wheel.position.set(0, 0.46, 1.5)
  body.add(frontWheel.wheel, rearWheel.wheel)

  // handlebar
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.08), metal(0x111827))
  bar.position.set(0, 1.02, -0.85)
  body.add(bar)

  // rider
  const rider = new THREE.Group()
  const suitMat = metal(isPlayer ? 0x0a1626 : 0x1a0a20)
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.4), suitMat)
  legs.position.set(0, 0.72, 0.5)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.32), suitMat)
  torso.position.set(0, 1.26, 0.15)
  const chestGlow = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.05), glow(primary))
  chestGlow.position.set(0, 1.3, -0.03)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 16), metal(0x0c1220))
  head.position.set(0, 1.72, 0.06)
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.07, 0.1), glow(isPlayer ? COLORS.player : secondary))
  visor.position.set(0, 1.74, -0.12)
  rider.add(legs, torso, chestGlow, head, visor)
  rider.position.y = 0
  body.add(rider)

  // arms (pivot at shoulders)
  const armL = buildArm(-1, primary)
  const armR = buildArm(1, primary)
  rider.add(armL.group, armR.group)

  // underglow pool
  const underglow = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 3.4), glow(primary, 0.45))
  underglow.rotation.x = -Math.PI / 2
  underglow.position.y = 0.04
  body.add(underglow)

  group.add(body)

  return {
    group,
    refs: {
      frontSpin: frontWheel.spin,
      rearSpin: rearWheel.spin,
      armL: armL.group,
      armR: armR.group,
      underglow,
      visor,
      trim,
    } as BikeRefs,
  }
}

function buildWheel(radius: number, tube: number, rimColor: number) {
  const wheel = new THREE.Group()
  const spin = new THREE.Group()
  const tire = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, 20), metal(0x070a12))
  tire.rotation.y = Math.PI / 2
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.62, 0.045, 6, 18), glow(rimColor))
  rim.rotation.y = Math.PI / 2
  const spokes = new THREE.Group()
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.05, radius * 1.9, 0.06), glow(rimColor))
    spoke.rotation.x = (i / 3) * Math.PI
    spokes.add(spoke)
  }
  spin.add(tire, rim, spokes)
  wheel.add(spin)
  return { wheel, spin }
}

function buildArm(side: number, color: number) {
  const group = new THREE.Group()
  group.position.set(side * 0.27, 1.4, 0.12)
  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), metal(0x0c1220))
  upper.position.y = -0.18
  const emitter = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), glow(color))
  emitter.position.y = -0.45
  group.add(upper, emitter)
  return { group }
}

export class Bike {
  readonly group: THREE.Group
  x = 0
  z = 0
  speed = 0
  steerVel = 0
  lean = 0
  hp: number = 100
  maxHp: number = 100
  alive = true
  scheme: BikeScheme

  protected refs: BikeRefs
  protected knock = 0

  constructor(scheme: BikeScheme, isPlayer: boolean) {
    this.scheme = scheme
    const built = buildBike(scheme, isPlayer)
    this.group = built.group
    this.refs = built.refs
  }

  get isDead(): boolean {
    return !this.alive
  }

  step(dt: number) {
    // lateral motion + road clamp
    this.x += this.steerVel * dt
    if (this.x > WORLD.roadHalf) {
      this.x = WORLD.roadHalf
      this.steerVel = Math.min(0, this.steerVel) * -0.2
    } else if (this.x < -WORLD.roadHalf) {
      this.x = -WORLD.roadHalf
      this.steerVel = Math.max(0, this.steerVel) * -0.2
    }
    this.group.position.x = this.x
    this.group.position.z = this.z

    // wheel spin
    const spin = (this.speed * dt) / 0.44
    this.refs.frontSpin.rotation.x -= spin
    this.refs.rearSpin.rotation.x -= spin

    // visual lean
    const targetLean = -this.steerVel * DRIVE.leanFactor
    this.lean += (targetLean - this.lean) * Math.min(1, dt * 9)
    let roll = this.lean
    if (this.knock > 0) {
      this.knock = Math.max(0, this.knock - dt * 2.2)
      roll += Math.sin(this.knock * 42) * 0.16 * this.knock
      this.group.rotation.z = roll
    } else {
      this.group.rotation.z = roll
    }
  }

  takeHit(dir: number) {
    this.applyKnock(dir, 1)
  }

  public applyKnock(dir: number, scale = 1) {
    this.steerVel += dir * COMBAT.knockback * scale
    this.knock = 1
  }

  /** small AI-only steering helper — steer toward a target x */
  steerToward(targetX: number, maxVel: number, dt: number) {
    const dx = targetX - this.x
    const desired = THREE.MathUtils.clamp(dx * 3.2, -maxVel, maxVel)
    this.steerVel += (desired - this.steerVel) * Math.min(1, dt * 6)
  }
}
