import * as THREE from 'three'
import { COLORS, WORLD } from '../game/constants'
import { makeGridTexture, makeRoadTexture, makeSunTexture, makeWindowTexture, makeGlowTexture } from '../game/textures'

/**
 * The synthwave world: scrolling grid, elevated neon road, recycled light
 * pylons, a distant neon skyline, the retro sun and a starfield.
 */
export class Environment {
  readonly root = new THREE.Group()

  private gridTex: THREE.CanvasTexture
  private roadTex: THREE.CanvasTexture
  private posts: THREE.Group[] = []
  private postSpan = 0

  constructor() {
    this.gridTex = makeGridTexture()
    this.roadTex = makeRoadTexture()
    this.buildGround()
    this.buildRoad()
    this.buildPosts()
    this.buildSkyline()
    this.buildSun()
    this.buildStars()
  }

  private buildGround() {
    const geo = new THREE.PlaneGeometry(520, 520)
    const mat = new THREE.MeshBasicMaterial({ map: this.gridTex, depthWrite: false })
    const ground = new THREE.Mesh(geo, mat)
    ground.rotation.x = -Math.PI / 2
    ground.position.set(0, -0.02, -110)
    this.gridTex.repeat.set(14, 14)
    this.root.add(ground)
  }

  private buildRoad() {
    const half = WORLD.roadHalf
    const len = WORLD.horizonZ - 30 // z from -170 to +30
    const geo = new THREE.PlaneGeometry(half * 2, -len)
    const mat = new THREE.MeshStandardMaterial({
      map: this.roadTex,
      roughness: 0.9,
      metalness: 0.15,
      emissive: 0x050a18,
      emissiveIntensity: 0.4,
    })
    const road = new THREE.Mesh(geo, mat)
    road.rotation.x = -Math.PI / 2
    road.position.set(0, 0.02, 30 + len / 2)
    this.roadTex.repeat.set(1, 26)
    this.root.add(road)

    // raised glowing edges
    const edgeMat = new THREE.MeshBasicMaterial({ color: COLORS.roadEdge })
    for (const s of [-1, 1]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, -len), edgeMat)
      edge.position.set(s * (half + 0.05), 0.12, 30 + len / 2)
      this.root.add(edge)
    }
  }

  private buildPosts() {
    const spacing = 10
    const startZ = 26
    const endZ = WORLD.horizonZ - 4
    const count = Math.floor((startZ - endZ) / spacing) + 1
    this.postSpan = spacing * count

    const glowTex = makeGlowTexture()

    for (let i = 0; i < count; i++) {
      const z = startZ - i * spacing
      for (const s of [-1, 1]) {
        const post = new THREE.Group()
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.14, 2.4, 6),
          new THREE.MeshStandardMaterial({ color: 0x101828, roughness: 0.5, metalness: 0.8 })
        )
        pole.position.y = 1.2
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 12, 12),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? COLORS.roadEdge : COLORS.grid })
        )
        orb.position.y = 2.45
        const glow = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: glowTex,
            color: i % 2 === 0 ? COLORS.roadEdge : COLORS.grid,
            transparent: true,
            opacity: 0.7,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        )
        glow.scale.setScalar(2.4)
        glow.position.y = 2.45
        post.add(pole, orb, glow)
        post.position.set(s * (WORLD.roadHalf + 1.6), 0, z)
        this.root.add(post)
        this.posts.push(post)
      }
    }
  }

  private buildSkyline() {
    const matCache = new Map<string, THREE.MeshBasicMaterial>()
    const rng = mulberry32(1337)
    const geo = new THREE.BoxGeometry(1, 1, 1)

    const place = (cx: number, spread: number, count: number, zMin: number, zMax: number) => {
      for (let i = 0; i < count; i++) {
        const w = 3 + rng() * 7
        const h = 4 + rng() * 16
        const d = 3 + rng() * 6
        const x = cx + (rng() - 0.5) * spread
        const z = zMin - rng() * (zMin - zMax)
        const hue = rng() > 0.5 ? 'rgba(0,240,255,' : 'rgba(255,47,214,'
        const key = hue + Math.round(rng() * 3)
        let mat = matCache.get(key)
        if (!mat) {
          mat = new THREE.MeshBasicMaterial({
            map: makeWindowTexture(hue + '1)', 0.16 + rng() * 0.2),
          })
          mat.fog = false
          matCache.set(key, mat)
        }
        const b = new THREE.Mesh(geo, mat)
        b.scale.set(w, h, d)
        b.position.set(x, h / 2, z)
        this.root.add(b)
      }
    }

    place(-(WORLD.roadHalf + 14), 26, 40, -30, WORLD.horizonZ)
    place(WORLD.roadHalf + 14, 26, 40, -30, WORLD.horizonZ)
    // a couple of hero towers straight ahead, behind the sun
    const hero = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        map: makeWindowTexture('rgba(0,240,255,', 0.3),
      })
    )
    hero.material.fog = false
    hero.scale.set(9, 30, 9)
    hero.position.set(0, 15, WORLD.horizonZ - 6)
    this.root.add(hero)
  }

  private buildSun() {
    const sunGeo = new THREE.CircleGeometry(15, 48)
    const sunMat = new THREE.MeshBasicMaterial({ map: makeSunTexture(), depthWrite: false, fog: false })
    const sun = new THREE.Mesh(sunGeo, sunMat)
    sun.position.set(0, 16, WORLD.horizonZ)
    this.root.add(sun)

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeGlowTexture(),
        color: COLORS.sunTop,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    )
    glow.scale.setScalar(66)
    glow.position.set(0, 16, WORLD.horizonZ - 4)
    this.root.add(glow)
  }

  private buildStars() {
    const N = 420
    const pos = new Float32Array(N * 3)
    const rng = mulberry32(77)
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (rng() - 0.5) * 240
      pos[i * 3 + 1] = 10 + rng() * 70
      pos[i * 3 + 2] = -60 - rng() * 130
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const mat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.5,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      sizeAttenuation: true,
    })
    this.root.add(new THREE.Points(geo, mat))
  }

  /** Advance world scrolling by the given forward speed. */
  update(dt: number, speed: number) {
    const k = speed * dt
    // scroll textures toward the camera (+Z ⇒ decreasing V)
    this.roadTex.offset.y -= k / 7
    this.gridTex.offset.y -= k / 5.2

    for (const p of this.posts) {
      p.position.z += k
      if (p.position.z > 30) p.position.z -= this.postSpan
    }
  }
}

// Deterministic RNG for stable scenery.
function mulberry32(seed: number) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
