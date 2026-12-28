import * as T from 'three'
import { Spring } from './spring'
import { surface, typewriter } from './model'

export const finishes = { Vermilion: '#c9210b', Sage: '#76968a', Midnight: '#334965', Onyx: '#3f4042' }
export type Finish = keyof typeof finishes

function studio() {
  const { ctx, texture } = surface(1024, 512)
  const grad = ctx.createLinearGradient(0, 0, 0, 512)
  for (const [v, c] of [
    [0, '#fffaf0'],
    [0.31, '#dadce2'],
    [0.45, '#726960'],
    [0.53, '#151414'],
    [0.62, '#a9937e'],
    [1, '#67625a'],
  ] as const)
    grad.addColorStop(v, c)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 1024, 512)
  ctx.fillStyle = '#fff'
  for (const x of [2, 388, 584, 842]) ctx.fillRect(x, 110, 86, 141)
  ctx.fillRect(0, 268, 1024, 16)
  ctx.fillStyle = '#201e20'
  ctx.fillRect(0, 292, 1024, 44)
  texture.mapping = T.EquirectangularReflectionMapping
  return texture
}

export function createMachine(host: HTMLElement, finish: Finish, onKey: (key: string) => void) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
  const canvas = renderer.domElement
  renderer.setPixelRatio(Math.min(Math.max(window.devicePixelRatio * 1.25, 1.7), 2.25))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(18.98, 1.92, 0.1, 70)
  camera.position.set(0, 17.64, 21.4)
  camera.lookAt(0, 2.22, 0)
  scene.environment = studio()
  scene.environmentIntensity = 0.48
  const keyLight = new T.DirectionalLight(0xfff6ee, 2.19)
  keyLight.position.set(-7, 9, 3)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(1024, 1024)
  Object.assign(keyLight.shadow.camera, {
    left: -8.3,
    right: 8.3,
    top: 8.3,
    bottom: -8.3,
    near: 1,
    far: 26,
  })
  keyLight.shadow.normalBias = 0.022
  keyLight.shadow.bias = -0.00032
  keyLight.shadow.radius = 2.4
  scene.add(keyLight)
  const rim = new T.DirectionalLight(0xfff9f8, 0.88)
  rim.position.set(5, 7, -6)
  scene.add(rim)
  const softbox = new T.PointLight(0xfff6ee, 28)
  softbox.position.set(-3.6, 7.6, 0.1)
  scene.add(softbox)
  const model = typewriter(finishes[finish])
  scene.add(model.root)
  const { keys, hammer, carriage } = model
  // The writing surface feeds into the roller in both lighting modes.
  // The lamp sits just behind the guide and lights the brass from below.
  const bulb = new T.PointLight(0xffcb84, 0, 5)
  bulb.position.set(0, 3.65, -2.05)
  scene.add(bulb)
  let night = false
  let printed = ''
  function illuminate(dark: boolean, intensity: number, warmth: number) {
    night = dark
    carriage.repaint(printed, dark)
    scene.environmentIntensity = dark ? 0.2 : 0.48
    keyLight.color.setHex(dark ? 0xffdfad : 0xfff6ee)
    keyLight.intensity = dark ? 1.65 : 2.19
    rim.color.setHex(dark ? 0xffdda6 : 0xfff9f8)
    rim.intensity = dark ? 0.57 : 0.88
    softbox.color.setHex(dark ? 0xffcf88 : 0xfff6ee)
    softbox.position.set(dark ? -6 : -3.6, dark ? 6 : 7.6, 0.1)
    softbox.intensity = dark ? 34 : 28
    bulb.color.setHex(0xfff8e8).lerp(new T.Color(0xff9a37), warmth)
    bulb.intensity = (dark ? 5.6 : 3.4) * intensity
    model.lens.color.setHex(0x66402e).lerp(bulb.color, Math.sqrt(intensity))
  }
  hammer.visible = false
  illuminate(document.documentElement.dataset.theme === 'dark', 0.72, 0.48)
  const codes: Record<string, string> = {
    Backspace: '←',
    Enter: '↵',
    Tab: '⇥',
    CapsLock: '⇪',
    Shift: '⇧',
  }
  const plain = "1234567890-=[];',./"
  const shifted = '!@#$%^&*()_+{}:"<>?'
  const labelFor = (key: string) => codes[key] ?? plain[shifted.indexOf(key)] ?? key.toUpperCase()
  const held = new Map<string, string>()
  let frame = 0,
    previous = 0,
    shift = false,
    caps = false
  let column = 0,
    line = 0,
    ribbon = 0,
    impactAt = 0,
    leverUntil = 0
  let pending = ''
  const slide = new Spring(),
    lever = new Spring(),
    feed = new Spring()
  const stroke = new Spring(),
    spool = new Spring(),
    recoil = new Spring()
  const still = window.matchMedia('(prefers-reduced-motion: reduce)')
  const redraw = () => {
    if (host.hidden) return
    model.syncKeys()
    renderer.render(scene, camera)
  }

  // The escapement advances after the type slug hits. Spaces trip the
  // escapement directly without moving either the typebar or ribbon.
  function advance(text: string, stamp: boolean, now: number) {
    const n = Array.from(text).length
    const row = Math.floor(n / 47)
    if (row !== line) {
      leverUntil = now + 74
      feed.jump(row > line ? 1 : -1)
    }
    if (stamp) {
      ribbon += 0.098
      recoil.speed = Math.min(1.5, recoil.speed + 0.94)
    }
    line = row
    column = n % 47
    printed = text
    carriage.repaint(text, night, feed.value)
    impactAt = 0
  }

  const project = (now: number) => {
    frame = 0
    const dt = Math.min(0.06, Math.max(0.001, (now - previous) / 1000))
    previous = now
    const reduced = still.matches
    let active = false
    const heldLabels = new Set(held.values())
    for (const k of keys) {
      const latched = (k.label === '⇧' && shift) || (k.label === '⇪' && caps)
      const down = latched || now - k.hit < 45 || (k.hit >= 0 && heldLabels.has(k.label))
      const depth = k.label === ' ' ? 0.142 : 0.236
      if (reduced) k.travel.jump(latched ? depth : 0)
      else if (k.travel.advance(dt, down ? depth : 0, down ? 16 : 9, down ? 0.66 : 0.55, depth))
        active = true
      if (!reduced && now - k.hit < 45) active = true
      k.group.position.y = k.y - k.travel.value
      k.group.rotation.x = (k.label === ' ' ? 0 : 0.126) - k.travel.value * 0.24
    }
    const striking = impactAt > 0 && (reduced || now >= impactAt)
    if (striking) {
      if (!reduced) {
        stroke.jump(0.61)
        stroke.speed = -3.1
      }
      advance(pending, true, now)
    }
    const position = -column * (host.clientWidth > window.innerWidth ? 0.018 : 0.026)
    if (reduced) {
      slide.jump(position)
      for (const spring of [stroke, lever, recoil, feed]) spring.jump(0)
      spool.jump(ribbon)
      carriage.repaint(printed, night)
    } else {
      // Show contact for a full frame even on slower displays.
      if (striking || stroke.advance(dt, impactAt ? 0.61 : 0, impactAt ? 14 : 9, 0.54, 0.61) || impactAt)
        active = true
      const returning = now < leverUntil || Math.abs(position - slide.value) > 0.32
      if (slide.advance(dt, position, returning ? 4.6 : 8.5, 0.72)) active = true
      if (lever.advance(dt, now < leverUntil ? 1 : 0, 6, 0.63)) active = true
      if (spool.advance(dt, ribbon, 7, 0.89)) active = true
      if (recoil.advance(dt, 0, 10, 0.55)) active = true
      if (feed.value !== 0) {
        if (feed.advance(dt, 0, 5.8, 0.91)) active = true
        carriage.repaint(printed, night, feed.value)
      }
    }
    hammer.rotation.x = stroke.value
    hammer.visible = stroke.value > 0.018
    carriage.group.position.x = slide.value
    carriage.group.position.z = -recoil.value
    carriage.lever.rotation.y = -lever.value * 0.32
    carriage.lever.rotation.z = -lever.value * 0.27
    model.reels[0].rotation.y = spool.value
    model.reels[1].rotation.y = spool.value * 0.87
    model.root.rotation.x = -recoil.value * 0.022
    redraw()
    if (active) frame = requestAnimationFrame(project)
  }
  const update = () => {
    if (frame) return
    previous = performance.now() - 8
    frame = requestAnimationFrame(project)
  }
  window.addEventListener(
    'keydown',
    (event) => {
      if (document.querySelector('dialog[open]')) return
      const label = labelFor(event.key)
      held.set(event.code, label)
      if (event.key === 'Shift' || event.key === 'CapsLock') {
        const key = keys.find((k) => k.label === label)
        if (key) key.hit = performance.now()
        update()
      }
    },
    true,
  )
  window.addEventListener('keyup', (event) => {
    if (held.delete(event.code)) update()
  })
  window.addEventListener('blur', () => {
    held.clear()
    update()
  })
  const resize = () => {
    const { width, height } = host.getBoundingClientRect()
    if (width < 1 || height < 1) return
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    redraw()
  }
  const watcher = new ResizeObserver(resize)
  watcher.observe(host)
  host.append(canvas)
  resize()
  host.classList.add('ready')
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    host.classList.remove('ready')
  })
  canvas.addEventListener('webglcontextrestored', () => {
    resize()
    host.classList.add('ready')
  })
  const ray = new T.Raycaster()
  const pick = (event: PointerEvent) => {
    const { left, top, width, height } = canvas.getBoundingClientRect()
    ray.setFromCamera(
      new T.Vector2(((event.clientX - left) / width) * 2 - 1, 1 - ((event.clientY - top) / height) * 2),
      camera,
    )
    const hit = ray.intersectObjects(keys.map((k) => k.group))[0]
    return hit && keys.find((k) => k.group === hit.object.parent)
  }
  canvas.onpointermove = (e) => {
    canvas.style.cursor = pick(e) ? 'pointer' : ''
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return
    const hit = pick(e)
    if (!hit) return
    e.preventDefault()
    if (hit.label === '⇧' || hit.label === '⇪') {
      if (hit.label === '⇪') caps = !caps
      else shift = !shift
      hit.hit = performance.now()
      update()
      return
    }
    const actions: Record<string, string> = { '←': 'Backspace', '↵': ' ', '⇥': ' ' }
    const shiftedLabel = shift && shifted[plain.indexOf(hit.label)]
    const key =
      actions[hit.label] ?? (shiftedLabel || (shift !== caps ? hit.label : hit.label.toLowerCase()))
    shift = false
    canvas.setPointerCapture(e.pointerId)
    held.set('pointer' + e.pointerId, hit.label)
    onKey(key)
  }
  canvas.onlostpointercapture = (e) => {
    held.delete('pointer' + e.pointerId)
    update()
  }
  return {
    lighting(dark: boolean, intensity: number, warmth: number) {
      illuminate(dark, intensity, warmth)
      update()
    },
    paint(color: Finish) {
      model.lacquer.color.set(finishes[color])
      update()
    },
    write(text: string, key?: string) {
      const now = performance.now()
      if (impactAt) advance(pending, true, now)
      if (!key && !text) {
        shift = caps = false
        held.clear()
        if (column > 1) leverUntil = now + 74
      }
      if (key) {
        const hit = keys.find((k) => k.label === labelFor(key))
        if (hit) hit.hit = now
        if (key !== ' ' && key !== 'Backspace') {
          model.strikeAngle((hit?.group.position.x ?? 0) * 0.194)
          stroke.jump(0)
          stroke.speed = 12
          pending = text
          impactAt = now + 32
        }
      }
      if (!impactAt) advance(text, false, now)
      update()
    },
  }
}
