// Coordinates are in machine space. Y is up, Z faces the typist.
import * as T from 'three'
import { Spring } from './spring'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function surface(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  const texture = new T.CanvasTexture(c)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return { ctx, texture }
}

const halfPi = Math.PI * 0.5
const standard = (color: string, roughness = 0.42, metalness = 0.05) =>
  new T.MeshStandardMaterial({ color, roughness, metalness })
const chrome = standard('#e1ded6', 0.23, 0.93)
const steel = standard('#858481', 0.35, 0.83)
const deep = standard('#191618', 0.46, 0.4)
const black = standard('#19191a', 0.26, 0.25)
const rubber = standard('#1b1919', 0.73)
const ivory = standard('#f7edd8', 0.28)
const red = standard('#a92221', 0.65)

type Parent = T.Group | T.Scene
function place(g: Parent, geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number) {
  const mesh = new T.Mesh(geo, mat)
  mesh.position.set(x, y, z)
  mesh.castShadow = mesh.receiveShadow = true
  g.add(mesh)
  return mesh
}

function box(
  g: Parent,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0,
) {
  return place(
    g,
    r ? new RoundedBoxGeometry(w, h, d, r < 0.1 ? 2 : 4, r) : new T.BoxGeometry(w, h, d),
    mat,
    x,
    y,
    z,
  )
}
function disc(
  g: Parent,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  horizontal = false,
) {
  const m = place(g, new T.CylinderGeometry(r, r, h, r < 0.1 ? 10 : 48), mat, x, y, z)
  if (horizontal) m.rotation.z = halfPi
  return m
}
function ring(g: Parent, mat: T.Material, x: number, y: number, z: number, r: number, thick: number) {
  const m = place(g, new T.TorusGeometry(r, thick, 8, 48), mat, x, y, z)
  m.rotation.x = halfPi
  return m
}
function decal(
  g: Parent,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  angle = -halfPi,
) {
  const mesh = place(g, new T.PlaneGeometry(w, d), mat, x, y, z)
  mesh.rotation.x = angle
  mesh.castShadow = false
  return mesh
}
function print(texture: T.Texture) {
  return new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })
}

// Collapse the hundreds of fixed mechanical parts to a draw call per finish.
function batch(parent: T.Group) {
  const buckets = new Map<T.Material, T.BufferGeometry[]>()
  for (const item of [...parent.children]) {
    if (!(item instanceof T.Mesh) || item.material.transparent || item.userData.moving) continue
    item.updateMatrix()
    const geo = item.geometry.index ? item.geometry.toNonIndexed() : item.geometry
    geo.applyMatrix4(item.matrix)
    if (!buckets.has(item.material)) buckets.set(item.material, [])
    buckets.get(item.material)!.push(geo)
    parent.remove(item)
  }
  for (const [mat, geos] of buckets) {
    place(parent, mergeGeometries(geos), mat, 0, 0, 0)
    for (const geo of geos) geo.dispose()
  }
}

function makeCarriage(parent: T.Group) {
  const g = new T.Group()
  parent.add(g)
  const y = 2.65,
    z = -3.48
  box(g, steel, 0, y - 0.48, z - 0.24, 12.32, 0.63, 1.04, 0.12)
  box(g, deep, 0, y - 0.21, z - 0.34, 12.18, 0.76, 1.04, 0.1)
  disc(g, chrome, 0, y, z, 0.135, 14.52, true)
  disc(g, rubber, 0, y, z, 0.548, 11.74, true)
  disc(g, chrome, 0, y - 0.58, z + 0.67, 0.088, 12.14, true)
  for (const side of [-1, 1]) {
    disc(g, steel, side * 5.9, y, z, 0.557, 0.24, true)
    disc(g, chrome, side * 6.11, y, z, 0.495, 0.24, true)
    disc(g, deep, side * 6.28, y, z, 0.34, 0.15, true)
    disc(g, chrome, side * 6.48, y, z, 0.205, 0.21, true)
    disc(g, black, side * 6.91, y, z, 0.505, 0.66, true)
    for (let i = -3; i <= 3; i++) {
      disc(g, rubber, side * (6.91 + i * 0.073), y, z, 0.52, 0.042, true)
    }
    for (const x of [6.601, 7.21]) disc(g, chrome, side * x, y, z, 0.482, 0.048, true)
    disc(g, deep, side * 7.255, y, z, 0.422, 0.085, true)
    box(g, steel, side * 5.98, y - 0.08, z + 0.36, 0.24, 0.8, 0.46, 0.06)
    box(g, chrome, side * 5.86, y + 0.21, z + 0.55, 0.14, 0.56, 0.245, 0.06)
    disc(g, deep, side * 5.86, y + 0.24, z + 0.68, 0.053, 0.04).rotation.x = halfPi
  }
  // A short portion of the page curls over the rubber platen. Its texture
  // records the last row of impressions, then feeds up as the carriage returns.
  const { ctx, texture } = surface(1536, 208)
  const repaint = (text: string, dark: boolean, offset = 0) => {
    ctx.fillStyle = dark ? '#49433d' : '#fff9ed'
    ctx.fillRect(0, 0, 1536, 208)
    const fold = ctx.createLinearGradient(0, 0, 0, 208)
    fold.addColorStop(0, '#846c5130')
    fold.addColorStop(0.35, '#ffffff04')
    fold.addColorStop(1, '#150d08af')
    ctx.fillStyle = fold
    ctx.fillRect(0, 0, 1536, 208)
    ctx.fillStyle = dark ? '#fff1d2' : '#30251d'
    ctx.font = 'bold 46px "IBM Plex Mono", monospace'
    const letters = Array.from(text)
    const n = letters.length % 47
    const start = letters.length - n
    ctx.fillText(letters.slice(start).join(''), 104, 76 + offset * 97)
    if (start > 0 && offset > 0)
      ctx.fillText(letters.slice(start - 47, start).join(''), 104, -21 + offset * 97)
    texture.needsUpdate = true
  }
  repaint('', false)
  const sheet = new T.PlaneGeometry(9.7, 1, 1, 30)
  const points = sheet.attributes.position
  for (let i = 0; i < points.count; i++) {
    const t = (points.getY(i) + 0.5) * 2.04 - 0.41
    points.setXYZ(i, points.getX(i), y + Math.sin(t) * 0.575, z + Math.cos(t) * 0.575)
  }
  sheet.computeVertexNormals()
  const paper = new T.MeshStandardMaterial({ map: texture, side: T.DoubleSide, roughness: 1 })
  place(g, sheet, paper, 0, 0, 0).userData.moving = true
  // Paper bail and guide rollers.
  disc(g, chrome, 0, y + 0.32, z + 0.633, 0.048, 11.89, true)
  for (const x of [-3.96, 3.96]) {
    disc(g, rubber, x, y + 0.32, z + 0.633, 0.146, 0.52, true)
    for (const side of [-1, 1]) disc(g, chrome, x + side * 0.22, y + 0.32, z + 0.633, 0.151, 0.059, true)
  }
  // Bent chrome carriage-return lever, with a flattened thumb paddle.
  const lever = new T.Group()
  g.add(lever)
  lever.position.set(-6.07, y + 0.19, z + 0.16)
  box(lever, chrome, -0.16, 0.39, 0.16, 0.22, 1, 0.28, 0.08).rotation.z = 0.4
  box(lever, chrome, 0.478, 0.97, 0.22, 1.773, 0.145, 0.31, 0.066).rotation.z = 0.13
  box(lever, chrome, 1.52, 1.114, 0.31, 0.966, 0.17, 0.5, 0.08).rotation.z = 0.08
  batch(g)
  return { group: g, repaint, lever }
}

function makeBody(g: T.Group, lacquer: T.MeshPhysicalMaterial) {
  const shade = surface(512, 256)
  const c = shade.ctx
  const ao = c.createLinearGradient(0, 0, 0, 256)
  ao.addColorStop(0, '#0b0604fc')
  ao.addColorStop(0.73, '#140d09e9')
  ao.addColorStop(0.87, '#180a03b7')
  ao.addColorStop(1, '#1c070100')
  c.fillStyle = ao
  c.fillRect(0, 0, 512, 256)
  decal(g, print(shade.texture), 0, 1.055, 1.659, 10.496, 4.293, -halfPi + 0.167)
  const reels: T.Group[] = []
  const shadow = standard('#271b14', 0.31, 0.42)
  box(g, rubber, 0, 0.21, 0.15, 11.52, 0.38, 7.67, 0.18)
  box(g, shadow, 0, 0.38, 0.13, 11.8, 0.4, 7.9, 0.195)
  box(g, lacquer, 0, 0.67, 0.14, 11.88, 0.57, 7.93, 0.26)
  box(g, black, 0, 0.89, -1.94, 11.69, 0.8, 3.89, 0.16)
  box(g, deep, 0, 1.26, -2.19, 11.72, 1.22, 3.24, 0.22)
  box(g, deep, 0, 0.98, 1.48, 11.14, 0.34, 4.38, 0.16).rotation.x = 0.16
  // Sloping side rails, continuous from the high hood to the front lip.
  for (const side of [-1, 1]) {
    const rail = new RoundedBoxGeometry(0.73, 1.53, 7.24, 5, 0.265)
    const a = rail.attributes.position
    for (let i = 0; i < a.count; i++) {
      const z = a.getZ(i)
      const h = Math.min(1, (z + 0.78) / 4.44)
      const slope = Math.max(0, h) * 0.985
      a.setY(i, a.getY(i) - slope * Math.min(1, (a.getY(i) + 0.765) * 0.98))
    }
    rail.computeVertexNormals()
    place(g, rail, lacquer, side * 5.555, 1.415, 0.28)
    box(g, chrome, side * 5.205, 1.62, 1.66, 0.047, 0.05, 4.49, 0.023).rotation.x = 0.229
    box(g, black, side * 5.49, 1.73, -3.18, 0.63, 0.74, 0.69, 0.17)
    box(g, chrome, side * 5.51, 2.11, -3.09, 0.32, 0.085, 0.49, 0.04)
  }
  box(g, lacquer, 0, 0.888, 3.85, 11.62, 0.45, 0.51, 0.2)
  // A single rounded enamel hood with a scallop cut out for the type basket.
  const s = new T.Shape()
  s.moveTo(-5.81, 1.24)
  s.quadraticCurveTo(-5.81, 0.55, -5.13, 0.55)
  s.lineTo(5.13, 0.55)
  s.quadraticCurveTo(5.81, 0.55, 5.81, 1.24)
  s.lineTo(5.79, 2.15)
  s.quadraticCurveTo(5.79, 2.69, 5.15, 2.69)
  s.lineTo(3.0, 2.69)
  s.bezierCurveTo(2.46, 2.69, 2.43, 1.39, 0, 1.39)
  s.bezierCurveTo(-2.43, 1.39, -2.46, 2.69, -3.0, 2.69)
  s.lineTo(-5.15, 2.69)
  s.quadraticCurveTo(-5.81, 2.69, -5.81, 2.15)
  s.closePath()
  const hood = new T.ExtrudeGeometry(s, {
    depth: 0.58,
    bevelSize: 0.145,
    bevelThickness: 0.179,
    bevelSegments: 7,
    curveSegments: 28,
  })
  hood.rotateX(-halfPi)
  place(g, hood, lacquer, 0, 1.57, 0)
  // A fan of steel type bars inside the dark recess.
  box(g, deep, 0, 1.815, -2.1, 6, 0.28, 1.87, 0.11)
  for (let i = -27; i <= 27; i++) {
    const t = i / 27
    const length = 1.24 + t * t * 0.79
    const bar = box(
      g,
      i % 3 === 0 ? chrome : steel,
      t * 1.27,
      2.016,
      -2.15 - t * t * 0.22,
      0.041,
      0.082,
      length,
    )
    bar.rotation.y = t * 1.23
  }
  box(g, black, 0, 2.07, -2.635, 7.46, 0.269, 0.135)
  box(g, red, 0, 2.024, -2.55, 7.43, 0.119, 0.055)
  box(g, chrome, 0, 2.239, -2.686, 9.89, 0.066, 0.135, 0.029)
  const halo = surface(128, 128)
  const fade = halo.ctx.createRadialGradient(64, 64, 38, 64, 64, 64)
  fade.addColorStop(0, '#280f0b88')
  fade.addColorStop(1, '#280f0b00')
  halo.ctx.fillStyle = fade
  halo.ctx.fillRect(0, 0, 128, 128)
  const contact = print(halo.texture)
  for (const side of [-1, 1]) {
    decal(g, contact, side * 4.03 + 0.04, 2.332, -1.816, 2.22, 2.22)
    box(g, chrome, 0.323 * side, 2.329, -2.48, 0.1, 0.67, 0.184, 0.04).rotation.z = -0.375 * side
    box(g, steel, 0.365 * side, 2.544, -2.41, 0.186, 0.125, 0.109, 0.03)
    box(g, deep, 0.26 * side, 2.116, -2.4, 0.13, 0.37, 0.2, 0.03)
    disc(g, chrome, 0.341 * side, 2.38, -2.358, 0.054, 0.025).rotation.x = halfPi
    // Chrome trim, screws, and inset ribbon reels.
    const x = side * 4.03
    ring(g, shadow, x, 2.316, -1.816, 0.821, 0.051)
    disc(g, deep, x, 2.323, -1.816, 0.816, 0.074)
    ring(g, steel, x, 2.384, -1.816, 0.727, 0.036)
    const reel = new T.Group()
    reel.position.set(x, 2.389, -1.816)
    reels.push(reel)
    g.add(reel)
    disc(reel, black, 0, 0, 0, 0.68, 0.1)
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3
      const rx = 0.439 * Math.sin(a),
        rz = 0.439 * Math.cos(a)
      disc(reel, rubber, rx, 0.052, rz, 0.151, 0.017)
      ring(reel, steel, rx, 0.064, rz, 0.15, 0.012)
    }
    disc(reel, steel, 0, 0.103, 0, 0.214, 0.135)
    disc(reel, chrome, 0, 0.172, 0, 0.156, 0.071)
    box(reel, deep, 0, 0.211, 0, 0.166, 0.01, 0.029).rotation.y = side * 0.47
    batch(reel)
    box(g, chrome, side * 2.95, 2.33, -0.831, 3.29, 0.041, 0.033, 0.014)
    box(g, chrome, side * 3.08, 2.33, -0.952, 2.96, 0.041, 0.027, 0.012)
  }
  box(g, chrome, 0, 1.59, -0.387, 10.42, 0.041, 0.057, 0.02)
  const { ctx, texture } = surface(768, 185)
  ctx.font = 'italic bold 137px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#5f241c'
  ctx.fillText('Keystroke', 384, 140)
  ctx.fillStyle = '#ffefd8'
  ctx.fillText('Keystroke', 384, 134)
  decal(g, print(texture), 0, 2.338, -0.924, 2.36, 0.74)
  const scale = surface(2048, 85)
  scale.ctx.fillStyle = '#211e1c'
  scale.ctx.fillRect(0, 0, 2048, 85)
  scale.ctx.fillStyle = '#f7e6d5'
  scale.ctx.font = 'bold 39px monospace'
  scale.ctx.textAlign = 'center'
  for (let i = 0; i < 101; i++) {
    const x = 23 + i * 20
    if (i % 10 === 0) scale.ctx.fillText(String(i), x, 40)
    scale.ctx.fillRect(x, i % 5 === 0 ? 49 : 62, 3, 27)
  }
  decal(g, print(scale.texture), 0, 2.403, -2.73, 10.49, 0.385, -1.02)
  box(g, chrome, 0, 2.5, -2.91, 10.51, 0.044, 0.075, 0.02)
  // Stationary guide and brass reading lamp. The carriage travels behind it.
  const brass = standard('#d9ad6f', 0.24, 0.82)
  for (const side of [-1, 1]) {
    box(g, steel, side * 0.175, 2.99, -2.586, 0.076, 1.01, 0.095, 0.025).rotation.z = side * 0.235
    disc(g, brass, side * 0.21, 2.752, -2.528, 0.063, 0.054).rotation.x = halfPi
  }
  box(g, deep, 0, 3.5, -2.626, 0.126, 0.78, 0.116, 0.028)
  box(g, brass, 0, 3.51, -2.559, 0.035, 0.73, 0.015)
  box(g, deep, 0, 3.92, -2.67, 0.537, 0.145, 0.308, 0.061)
  box(g, brass, 0, 3.95, -2.666, 0.55, 0.035, 0.324, 0.016)
  const lens = new T.MeshBasicMaterial({ color: '#ffe2ab' })
  box(g, lens, 0, 4.006, -2.668, 0.406, 0.026, 0.229, 0.012)
  batch(g)
  return { reels, lens }
}

const rows = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', '←'],
  ['⇥', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']'],
  ['⇪', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", '↵'],
  ['⇧', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', '⇧'],
]
const shifted = '!@#$%^&*()_+'
export type Key = { label: string; group: T.Group; y: number; hit: number; travel: Spring }
function makeKeys(g: T.Group) {
  const keys: Key[] = []
  const labels = surface(128 * 13, 128 * 4)
  const ctx = labels.ctx
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const symbols = print(labels.texture)
  rows.forEach((row, r) => {
    const z = -0.095 + r * 0.796
    const y = 1.827 - r * 0.227
    const offset = [0, -0.118, 0.098, 0.026][r]
    row.forEach((label, i) => {
      const x = (i - (row.length - 1) / 2) * 0.776 + offset
      const group = new T.Group()
      group.position.set(x, y, z)
      group.rotation.x = 0.126
      const wide = label === '⇧'
      if (wide) group.position.x += i === 0 ? -0.145 : 0.145
      g.add(group)
      keys.push({ label, group, y, hit: -1000, travel: new Spring() })
      disc(g, steel, group.position.x, y - 0.44, z, 0.074, 0.49)
      if (wide) {
        box(group, deep, 0, -0.093, 0, 1.031, 0.247, 0.7, 0.122)
        box(group, chrome, 0, 0.013, 0, 1.023, 0.138, 0.683, 0.064)
        box(group, black, 0, 0.068, 0, 0.94, 0.128, 0.612, 0.058)
      } else {
        disc(group, deep, 0, -0.123, 0, 0.329, 0.225)
        disc(group, chrome, 0, -0.025, 0, 0.353, 0.14)
        ring(group, chrome, 0, 0.055, 0, 0.324, 0.03)
        disc(group, deep, 0, 0.045, 0, 0.303, 0.055)
        disc(group, ivory, 0, 0.078, 0, 0.287, 0.03)
      }
      ctx.fillStyle = wide ? '#fff5e4' : '#241f1a'
      ctx.font = 'bold 68px Arial, sans-serif'
      if (r === 0 && i < 12) {
        ctx.font = 'bold 42px Arial, sans-serif'
        ctx.fillText(shifted[i], i * 128 + 64, 34)
        ctx.font = 'bold 57px Arial, sans-serif'
        ctx.fillText(label, i * 128 + 64, 89)
      } else ctx.fillText(label, i * 128 + 64, r * 128 + 68)
      const face = decal(group, symbols, 0, wide ? 0.136 : 0.095, 0, 0.511, 0.511)
      const uv = face.geometry.attributes.uv
      for (let j = 0; j < uv.count; j++) uv.setXY(j, (uv.getX(j) + i) / 13, 1 - (r + 1 - uv.getY(j)) / 4)
    })
  })
  const space = new T.Group()
  space.position.set(0, 1.029, 3.35)
  g.add(space)
  for (const x of [-2.9, 2.9]) disc(g, chrome, x, 0.994, 3.35, 0.105, 0.31)
  box(space, deep, 0, 0.023, 0, 6.782, 0.258, 0.63, 0.126)
  box(space, chrome, 0, 0.101, 0, 6.733, 0.121, 0.66, 0.053)
  box(space, black, 0, 0.174, 0, 6.713, 0.185, 0.651, 0.086)
  keys.push({ label: ' ', group: space, y: 1.029, hit: -1000, travel: new Spring() })
  return keys
}

// All round keycaps share five pieces of geometry. Only their transforms change.
// Leave the printed legends separate, since each has distinct texture coordinates.
function instanceKeys(root: T.Group, keys: Key[]) {
  const rounds = keys.filter((k) => k.label !== ' ' && k.label !== '⇧')
  const parts = rounds[0].group.children.slice(0, -1) as T.Mesh[]
  const batches = parts.map((part) => {
    const mesh = new T.InstancedMesh(part.geometry, part.material, rounds.length)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.castShadow = true
    mesh.receiveShadow = true
    root.add(mesh)
    part.updateMatrix()
    return mesh
  })
  for (const key of rounds) {
    for (const part of key.group.children.slice(0, -1)) part.visible = false
  }
  const matrix = new T.Matrix4()
  return () => {
    rounds.forEach(({ group }, i) => {
      group.updateMatrix()
      batches.forEach((mesh, j) => {
        mesh.setMatrixAt(i, matrix.multiplyMatrices(group.matrix, parts[j].matrix))
      })
    })
    batches.forEach((mesh) => {
      mesh.instanceMatrix.needsUpdate = true
    })
  }
}

export function typewriter(color: string) {
  const root = new T.Group()
  const lacquer = new T.MeshPhysicalMaterial({
    color,
    metalness: 0.22,
    roughness: 0.25,
    clearcoat: 0.54,
    clearcoatRoughness: 0.19,
  })
  const carriage = makeCarriage(root)
  const keys = makeKeys(root)
  const { reels, lens } = makeBody(root, lacquer)
  const pivot = new T.Group()
  const hammer = new T.Group()
  root.add(pivot)
  pivot.add(hammer)
  // All typebars converge at the same print point from different basket angles.
  box(hammer, chrome, 0, 0, -0.814, 0.078, 0.07, 1.63)
  box(hammer, steel, 0, 0, -1.601, 0.17, 0.148, 0.292, 0.02)
  box(hammer, deep, 0, 0.03, -1.727, 0.13, 0.1, 0.06)
  function strikeAngle(angle: number) {
    pivot.rotation.y = angle
    pivot.position.set(Math.sin(angle) * 1.43, 2.018, -2.853 + Math.cos(angle) * 1.43)
  }
  strikeAngle(0)
  return {
    root,
    keys,
    carriage,
    hammer,
    strikeAngle,
    reels,
    lens,
    lacquer,
    syncKeys: instanceKeys(root, keys),
  }
}
