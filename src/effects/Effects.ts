import * as THREE from 'three'

const VS = /* glsl */ `
attribute float size;
attribute float alpha;
attribute vec3 color;
varying float vAlpha;
varying vec3 vColor;
void main() {
  vAlpha = alpha;
  vColor = color;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * (300.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}
`

const FS = /* glsl */ `
varying float vAlpha;
varying vec3 vColor;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.04, d) * vAlpha;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor, a);
}
`

interface Particle {
  alive: boolean
  life: number
  maxLife: number
  px: number
  py: number
  pz: number
  vx: number
  vy: number
  vz: number
  size: number
  r: number
  g: number
  b: number
  gravity: number
  drag: number
}

/** GPU point-sprite particle pool with a soft additive shader. */
class ParticleSystem {
  readonly points: THREE.Points
  private geo: THREE.BufferGeometry
  private pos: Float32Array
  private col: Float32Array
  private size: Float32Array
  private alpha: Float32Array
  private pool: Particle[] = []
  private cursor = 0
  private count: number

  constructor(count = 1800) {
    this.count = count
    this.pos = new Float32Array(count * 3)
    this.col = new Float32Array(count * 3)
    this.size = new Float32Array(count)
    this.alpha = new Float32Array(count)
    for (let i = 0; i < count; i++) this.pool.push(makeParticle())

    this.geo = new THREE.BufferGeometry()
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3))
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3))
    this.geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1))
    this.geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1))

    const mat = new THREE.ShaderMaterial({
      vertexShader: VS,
      fragmentShader: FS,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.points = new THREE.Points(this.geo, mat)
    this.points.frustumCulled = false
  }

  spawn(opts: {
    x: number
    y: number
    z: number
    vx?: number
    vy?: number
    vz?: number
    color: number
    size?: number
    life?: number
    gravity?: number
    drag?: number
    speed?: number
  }) {
    const p = this.pool[this.cursor]
    this.cursor = (this.cursor + 1) % this.count
    const c = new THREE.Color(opts.color)
    p.alive = true
    p.life = p.maxLife = opts.life ?? 0.6
    p.px = opts.x
    p.py = opts.y
    p.pz = opts.z
    const ang = Math.random() * Math.PI * 2
    const sp = (opts.speed ?? 1) * (0.3 + Math.random() * 0.7)
    p.vx = opts.vx ?? Math.cos(ang) * sp
    p.vy = opts.vy ?? Math.sin(ang) * sp * 0.6 + (opts.life ? 1.5 : 0)
    p.vz = opts.vz ?? (Math.random() - 0.5) * sp
    p.size = opts.size ?? 0.5
    p.r = c.r
    p.g = c.g
    p.b = c.b
    p.gravity = opts.gravity ?? 0
    p.drag = opts.drag ?? 2
  }

  update(dt: number) {
    for (let i = 0; i < this.count; i++) {
      const p = this.pool[i]
      if (!p.alive) {
        this.alpha[i] = 0
        continue
      }
      p.life -= dt
      if (p.life <= 0) {
        p.alive = false
        this.alpha[i] = 0
        continue
      }
      p.vy -= p.gravity * dt
      const d = Math.max(0, 1 - p.drag * dt)
      p.vx *= d
      p.vy *= d
      p.vz *= d
      p.px += p.vx * dt
      p.py += p.vy * dt
      p.pz += p.vz * dt

      const a = p.life / p.maxLife
      this.pos[i * 3] = p.px
      this.pos[i * 3 + 1] = p.py
      this.pos[i * 3 + 2] = p.pz
      this.col[i * 3] = p.r
      this.col[i * 3 + 1] = p.g
      this.col[i * 3 + 2] = p.b
      this.size[i] = p.size * (0.6 + 0.4 * a)
      this.alpha[i] = a
    }
    this.geo.attributes.position.needsUpdate = true
    this.geo.attributes.color.needsUpdate = true
    this.geo.attributes.size.needsUpdate = true
    this.geo.attributes.alpha.needsUpdate = true
  }
}

function makeParticle(): Particle {
  return {
    alive: false,
    life: 0,
    maxLife: 1,
    px: 0,
    py: 0,
    pz: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    size: 0.5,
    r: 1,
    g: 1,
    b: 1,
    gravity: 0,
    drag: 2,
  }
}

interface Chunk {
  mesh: THREE.Mesh
  mat: THREE.MeshBasicMaterial
  vx: number
  vy: number
  vz: number
  rx: number
  ry: number
  rz: number
  life: number
}

/** Tumbling glowing debris shards. */
class DebrisSystem {
  readonly root = new THREE.Group()
  private chunks: Chunk[] = []
  private poolSize = 48

  constructor() {
    const geo = new THREE.BoxGeometry(0.16, 0.16, 0.3)
    for (let i = 0; i < this.poolSize; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.visible = false
      this.root.add(mesh)
      this.chunks.push({ mesh, mat, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, life: 0 })
    }
  }

  spawn(x: number, y: number, z: number, color: number, count: number) {
    const c = new THREE.Color(color)
    let placed = 0
    for (const ch of this.chunks) {
      if (ch.life > 0) continue
      ch.life = 0.9 + Math.random() * 0.8
      ch.mesh.visible = true
      ch.mesh.position.set(x, y + 0.3, z)
      ch.mat.color.copy(c)
      ch.mat.opacity = 1
      const a = Math.random() * Math.PI * 2
      const s = 4 + Math.random() * 9
      ch.vx = Math.cos(a) * s
      ch.vy = 4 + Math.random() * 7
      ch.vz = Math.sin(a) * s
      ch.rx = (Math.random() - 0.5) * 18
      ch.ry = (Math.random() - 0.5) * 18
      ch.rz = (Math.random() - 0.5) * 18
      ch.mesh.scale.setScalar(0.6 + Math.random() * 1.1)
      if (++placed >= count) break
    }
  }

  update(dt: number) {
    for (const ch of this.chunks) {
      if (ch.life <= 0) continue
      ch.life -= dt
      ch.vy -= 18 * dt
      ch.mesh.position.x += ch.vx * dt
      ch.mesh.position.y += ch.vy * dt
      ch.mesh.position.z += ch.vz * dt
      ch.mesh.rotation.x += ch.rx * dt
      ch.mesh.rotation.y += ch.ry * dt
      ch.mesh.rotation.z += ch.rz * dt
      if (ch.mesh.position.y < 0.05) {
        ch.mesh.position.y = 0.05
        ch.vy *= -0.4
        ch.vx *= 0.7
        ch.vz *= 0.7
      }
      const a = Math.min(1, ch.life / 0.4)
      ch.mat.opacity = a
      if (ch.life <= 0) ch.mesh.visible = false
    }
  }
}

interface Ring {
  mesh: THREE.Mesh
  life: number
  maxLife: number
  maxR: number
}

/** Expanding ground shockwave rings. */
class ShockwaveSystem {
  readonly root = new THREE.Group()
  private rings: Ring[] = []
  private pool: THREE.Mesh[] = []

  constructor() {
    for (let i = 0; i < 10; i++) {
      const geo = new THREE.RingGeometry(0.85, 1, 40)
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.rotation.x = -Math.PI / 2
      mesh.visible = false
      this.root.add(mesh)
      this.pool.push(mesh)
    }
  }

  spawn(x: number, z: number, color: number, maxR = 9, life = 0.5) {
    const mesh = this.pool.find((m) => !m.visible) ?? this.pool[0]
    mesh.visible = true
    mesh.position.set(x, 0.08, z)
    ;(mesh.material as THREE.MeshBasicMaterial).color.set(color)
    ;(mesh.material as THREE.MeshBasicMaterial).opacity = 0.9
    mesh.scale.setScalar(0.4)
    this.rings.push({ mesh, life, maxLife: life, maxR })
  }

  update(dt: number) {
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]
      r.life -= dt
      const t = 1 - r.life / r.maxLife
      const s = 0.4 + t * (r.maxR - 0.4)
      r.mesh.scale.setScalar(s)
      ;(r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - t)
      if (r.life <= 0) {
        r.mesh.visible = false
        this.rings.splice(i, 1)
      }
    }
  }
}

/** Convenience facade over particles + debris + shockwaves. */
export class Effects {
  readonly root = new THREE.Group()
  readonly particles: ParticleSystem
  readonly debris: DebrisSystem
  readonly shockwaves: ShockwaveSystem

  constructor() {
    this.particles = new ParticleSystem()
    this.debris = new DebrisSystem()
    this.shockwaves = new ShockwaveSystem()
    this.root.add(this.particles.points, this.debris.root, this.shockwaves.root)
  }

  update(dt: number) {
    this.particles.update(dt)
    this.debris.update(dt)
    this.shockwaves.update(dt)
  }

  /** impact sparks */
  spark(x: number, y: number, z: number, color: number, count = 16) {
    for (let i = 0; i < count; i++) {
      this.particles.spawn({
        x,
        y,
        z,
        color,
        size: 0.4 + Math.random() * 0.5,
        life: 0.35 + Math.random() * 0.4,
        speed: 9 + Math.random() * 10,
        gravity: 12,
        drag: 1.5,
      })
    }
  }

  /** engine / nitro flame */
  flame(x: number, y: number, z: number, color: number, count = 2) {
    for (let i = 0; i < count; i++) {
      this.particles.spawn({
        x: x + (Math.random() - 0.5) * 0.3,
        y: y + (Math.random() - 0.5) * 0.2,
        z: z + (Math.random() - 0.5) * 0.4,
        vx: (Math.random() - 0.5) * 0.6,
        vy: (Math.random() - 0.5) * 0.4,
        vz: 4 + Math.random() * 6,
        color,
        size: 0.5 + Math.random() * 0.4,
        life: 0.25 + Math.random() * 0.2,
        drag: 3,
      })
    }
  }

  /** full explosion */
  explosion(x: number, y: number, z: number, color: number) {
    // fireball core
    for (let i = 0; i < 46; i++) {
      this.particles.spawn({
        x,
        y,
        z,
        color: i % 3 === 0 ? 0xfff3c0 : color,
        size: 0.7 + Math.random() * 1.0,
        life: 0.5 + Math.random() * 0.5,
        speed: 12 + Math.random() * 14,
        gravity: 6,
        drag: 1.8,
      })
    }
    // smoke-ish embers
    for (let i = 0; i < 24; i++) {
      this.particles.spawn({
        x,
        y,
        z,
        color: 0x334155,
        size: 1.0 + Math.random() * 1.4,
        life: 0.9 + Math.random() * 0.8,
        speed: 3 + Math.random() * 5,
        gravity: -2,
        drag: 2.4,
      })
    }
    this.debris.spawn(x, y, z, color, 10)
    this.shockwaves.spawn(x, z, color, 11, 0.55)
  }
}
