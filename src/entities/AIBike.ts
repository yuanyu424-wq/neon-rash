import * as THREE from 'three'
import { Bike, BikeScheme } from './Bike'
import { COMBAT, DRIVE, WORLD, enemiesForWave, enemyHpForWave, enemySpeedForWave } from '../game/constants'

type AIState = 'cruise' | 'telegraph' | 'swing' | 'recover'

export interface AIUpdateResult {
  hitPlayer: boolean
}

export class AIBike extends Bike {
  state: AIState = 'cruise'
  private stateT = 0
  private attackCd = 1 + Math.random() * 2
  private laneX = 0
  private laneTimer = 1 + Math.random() * 2
  private targetZ = 0
  private armTarget: THREE.Group

  constructor(scheme: BikeScheme, wave: number) {
    super(scheme, false)
    this.hp = this.maxHp = enemyHpForWave(wave)
    this.laneX = WORLD.laneCenters[Math.floor(Math.random() * WORLD.laneCenters.length)]
    this.armTarget = this.refs.armR
  }

  update(dt: number, playerX: number, playerZ: number, playerSpeed: number, wave: number, playerAlive: boolean): AIUpdateResult {
    const result: AIUpdateResult = { hitPlayer: false }
    this.stateT += dt
    this.attackCd = Math.max(0, this.attackCd - dt)

    // hold a position in the pack (roughly alongside the player)
    const speedFactor = enemySpeedForWave(wave)
    const correction = THREE.MathUtils.clamp((this.z - this.targetZ) * 1.8, -5, 5)
    this.speed = THREE.MathUtils.clamp(playerSpeed * speedFactor + correction, 8, DRIVE.maxSpeed * 1.12)
    this.z += (playerSpeed - this.speed) * dt
    if (this.z > 6) this.z = 6
    if (this.z < -6) this.z = -6

    // occasionally retarget z-depth
    if (this.state === 'cruise' && Math.random() < dt * 0.4) {
      this.targetZ = (Math.random() - 0.5) * 5
    }

    const side = playerX >= this.x ? 1 : -1
    const dx = Math.abs(playerX - this.x)
    const dz = Math.abs(this.z - playerZ)

    switch (this.state) {
      case 'cruise': {
        // steer to lane, occasionally change lanes
        this.laneTimer -= dt
        if (this.laneTimer <= 0) {
          this.laneTimer = 1.5 + Math.random() * 2.5
          if (Math.random() < 0.75) {
            this.laneX = WORLD.laneCenters[Math.floor(Math.random() * WORLD.laneCenters.length)]
          }
        }
        // opportunistically drift toward the player to line up an attack
        const aim = dx < COMBAT.attackRange * 1.2 && dz < COMBAT.attackZRange ? playerX : this.laneX
        this.steerToward(aim, DRIVE.steerMax * 0.85, dt)
        this.relaxArm(dt)

        if (playerAlive && this.attackCd <= 0 && dx < COMBAT.attackRange * 0.95 && dz < COMBAT.attackZRange * 0.9) {
          this.enter('telegraph')
        }
        break
      }
      case 'telegraph': {
        this.steerToward(playerX, DRIVE.steerMax * 0.9, dt)
        // warning glow
        const warn = 0.6 + 0.4 * Math.sin(this.stateT * 30)
        ;(this.refs.visor.material as THREE.MeshBasicMaterial).color.setScalar(warn).lerp(new THREE.Color(0xff2d55), 0.5)
        this.raiseArm(dt)
        if (this.stateT >= COMBAT.aiTelegraph) this.enter('swing')
        break
      }
      case 'swing': {
        this.swipeArm(dt)
        if (!this.swung && this.stateT >= COMBAT.aiSwing * 0.6) {
          this.swung = true
          if (playerAlive && dx < COMBAT.attackRange && dz < COMBAT.attackZRange && Math.random() < COMBAT.aiHitChance) {
            result.hitPlayer = true
          }
        }
        if (this.stateT >= COMBAT.aiSwing) this.enter('recover')
        break
      }
      case 'recover': {
        this.relaxArm(dt)
        if (this.stateT >= COMBAT.aiRecover) {
          this.attackCd = COMBAT.aiAttackCooldown * (0.75 + Math.random() * 0.5)
          this.enter('cruise')
        }
        break
      }
    }

    super.step(dt)
    return result
  }

  private swung = false

  private enter(s: AIState) {
    this.state = s
    this.stateT = 0
    if (s === 'telegraph') this.swung = false
    if (s === 'recover') this.restoreVisor()
  }

  private restoreVisor() {
    ;(this.refs.visor.material as THREE.MeshBasicMaterial).color.set(this.scheme.secondary)
  }

  private raiseArm(dt: number) {
    this.armTarget.rotation.x += (-1.5 - this.armTarget.rotation.x) * Math.min(1, dt * 10)
  }

  private swipeArm(dt: number) {
    this.armTarget.rotation.x += (1.4 - this.armTarget.rotation.x) * Math.min(1, dt * 22)
  }

  private relaxArm(dt: number) {
    this.armTarget.rotation.x += (0 - this.armTarget.rotation.x) * Math.min(1, dt * 8)
  }

  takeHit(dir: number): void {
    this.damage(COMBAT.playerDamage, dir, 1)
  }

  damage(amount: number, dir: number, knockScale = 1): void {
    this.hp -= amount
    if (this.hp <= 0) {
      this.hp = 0
      this.alive = false
    }
    this.applyKnock(dir, knockScale)
  }
}
