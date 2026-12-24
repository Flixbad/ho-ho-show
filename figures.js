import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
const palette = [
  '#ea2449',
  '#009772',
  '#4281f5',
  '#9a57eb',
  '#ff8d22',
  '#ee568f',
]
const names = [
  'Renne',
  'Lutin',
  'Ours polaire',
  'Pingouin',
  'Bonhomme de neige',
  'Père Noël',
]
const icons = ['🦌', '🧝', '🐻‍❄️', '🐧', '⛄', '🎅']
const white = '#fff7e2',
  dark = '#261725',
  gold = '#ffbc27',
  rose = '#ff817d'
const sphere = new T.SphereGeometry(1, 28, 18),
  box = new RoundedBoxGeometry(1, 1, 1, 3, 0.14)
let renderer,
  broken = false
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1.59, 1.59, 1.77, -1.77, 0.1, 30)
camera.position.set(0, 2.38, 8)
camera.lookAt(0, 1.68, 0)
scene.add(new T.HemisphereLight(0xfffaff, 0xffdac2, 1.58))
for (const [x, y, z, c, p] of [
  [-4, 6, 5, 0xfff1de, 2.3],
  [4, 3, -4, 0xb7eaff, 3.8],
  [3, 1, 4, 0xdbeaff, 0.65],
]) {
  const l = new T.DirectionalLight(c, p)
  l.position.set(x, y, z)
  scene.add(l)
}
const mats = new Map()
function renderToy(code, yaw = 0, mood = '', live = false) {
  if (broken) return
  if (!renderer) {
    try {
      renderer = new T.WebGLRenderer({
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      })
      renderer.setSize(360, 400, false)
      renderer.domElement.addEventListener('webglcontextlost', () => {
        broken = true
      })
    } catch {
      broken = true
      return
    }
  }
  const [kind, pal, hat, face, outfit, item] = code.split('').map(Number)
  const color = palette[pal],
    fur = ['#bb6a39', '#efaa71', '#fffaf0', '#203044', '#f1faff', '#ffb380'][
      kind
    ]
  const root = new T.Group()
  scene.add(root)
  root.rotation.y = yaw
  const extra = []
  function mesh(g, c, x, y, z, w, h, d, r = 0) {
    if (!mats.has(c))
      mats.set(
        c,
        new T.MeshStandardMaterial({
          color: c,
          roughness: c === dark ? 0.21 : 0.48,
          metalness: c === gold ? 0.32 : 0,
        }),
      )
    const m = new T.Mesh(g, mats.get(c))
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    m.rotation.z = r
    root.add(m)
    return m
  }
  const ball = (...args) => mesh(sphere, ...args),
    cube = (...args) => mesh(box, ...args)
  function shape(g, c, x, y, z, r = 0) {
    extra.push(g)
    return mesh(g, c, x, y, z, 1, 1, 1, r)
  }
  function cord(c, points, width) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    return shape(new T.TubeGeometry(curve, 18, width, 10, false), c, 0, 0, 0)
  }
  function star(x, y, z, r) {
    const s = new T.Shape()
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5,
        b = r * (i % 2 ? 0.47 : 1)
      s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * b, Math.cos(a) * b)
    }
    s.closePath()
    shape(
      new T.ExtrudeGeometry(s, {
        depth: 0.025,
        bevelSize: 0.012,
        bevelThickness: 0.01,
        bevelSegments: 2,
      }),
      gold,
      x,
      y,
      z,
    )
  }
  const feet = [],
    arms = []
  function joint(start, x, y) {
    const g = new T.Group()
    g.position.set(x, y, 0)
    for (const child of root.children.slice(start)) {
      child.position.sub(g.position)
      g.add(child)
    }
    root.add(g)
    return g
  }
  const sleepy = mood === 'sleep',
    happy = mood === 'happy',
    sad = mood === 'sad'
  for (const side of [-1, 1]) {
    const start = root.children.length
    const x = side * 0.25
    ball(dark, x, 0.21, 0.03, 0.17, 0.2, 0.17)
    ball(
      kind === 3 ? gold : dark,
      x,
      0.135,
      0.12,
      0.225,
      0.135,
      0.29,
      -side * 0.1,
    )
    ball(color, x, 0.257, 0.01, 0.186, 0.06, 0.19)
    if (live) feet.push(joint(start, x, 0.38))
  }
  ball(outfit === 2 ? white : color, 0, 0.79, 0, 0.56, 0.63, 0.45)
  ball(outfit === 2 ? color : white, 0, 0.635, 0.003, 0.55, 0.09, 0.455)
  ball(dark, 0, 0.58, 0.004, 0.538, 0.079, 0.45)
  cube(gold, 0, 0.58, 0.454, 0.18, 0.145, 0.05)
  cube(dark, 0, 0.58, 0.48, 0.09, 0.07, 0.02)
  for (const side of [-1, 1]) {
    const start = root.children.length
    const raised = happy || (item && side === 1)
    ball(
      color,
      side * 0.56,
      0.9,
      0,
      0.18,
      0.335,
      0.195,
      side * (raised ? -1.07 : 0.52),
    )
    const y = raised ? 1.09 : 0.69,
      x = side * (raised ? 0.83 : 0.68)
    ball(
      white,
      x * 0.94,
      raised ? 1.04 : 0.75,
      0.035,
      0.18,
      0.1,
      0.187,
      side * (raised ? -1.06 : 0.45),
    )
    ball(fur, x, y, 0.08, 0.173, 0.176, 0.19)
    if (live) arms.push(joint(start, side * 0.46, 1.04))
  }
  if (outfit === 0) {
    star(0, 0.87, 0.456, 0.125)
    for (const x of [-0.26, 0.26]) ball(white, x, 0.82, 0.4, 0.037, 0.037, 0.03)
  }
  if (outfit === 1) {
    ball('#ffc33c', 0, 1.21, 0.01, 0.61, 0.18, 0.516)
    cube('#ffc33c', -0.22, 0.97, 0.455, 0.196, 0.53, 0.105, -0.2)
    for (let j = 0; j < 2; j++)
      cube(
        color,
        -0.25 + j * 0.015,
        0.78 + 0.085 * j,
        0.512,
        0.19,
        0.04,
        0.031,
        -0.2,
      )
  }
  if (outfit === 2)
    for (const side of [-1, 1])
      ball(color, side * 0.133, 1.04, 0.45, 0.16, 0.108, 0.073, -side * 0.3)
  if (outfit === 3) {
    for (let j = 0; j < 3; j++)
      ball(gold, 0, 0.77 + j * 0.136, 0.45, 0.048, 0.048, 0.04)
    for (const side of [-1, 1])
      cord(
        white,
        [
          [side * 0.27, 1.15, 0.42],
          [side * 0.14, 0.96, 0.46],
          [0, 0.8, 0.46],
        ],
        0.035,
      )
  }
  ball(fur, 0, 1.91, 0, 0.876, 0.793, 0.755)
  for (const s of [-1, 1]) {
    if (kind === 0 || hat === 4) {
      const x = s * 0.48
      cord(
        '#663627',
        [
          [x, 2.42, -0.19],
          [s * 0.64, 2.77, -0.2],
          [s * 0.78, 3.14, -0.17],
        ],
        0.076,
      )
      cord(
        '#663627',
        [
          [s * 0.67, 2.8, -0.19],
          [s * 0.94, 2.88, -0.18],
          [s * 1.04, 3.02, -0.16],
        ],
        0.066,
      )
      for (const [a, b] of [
        [0.78, 3.14],
        [1.04, 3.02],
      ])
        ball('#663627', s * a, b, -0.17, 0.076, 0.076, 0.076)
    }
    if ([0, 1, 2, 5].includes(kind)) {
      const ear = kind === 2 ? 0.223 : 0.16,
        ey = kind === 2 ? 2.45 : kind === 0 ? 2.31 : 1.98,
        ex = kind === 2 ? 0.62 : 0.84
      ball(
        fur,
        s * ex,
        ey,
        -0.06,
        ear,
        kind === 2 ? ear : 0.315,
        0.16,
        -s * 0.95,
      )
      ball(
        '#ef9787',
        s * ex,
        ey,
        0.065,
        ear * 0.63,
        kind === 2 ? 0.125 : 0.2,
        0.052,
        -s * 0.95,
      )
    }
    if (kind === 3)
      ball(white, s * 0.235, 1.87, 0.49, 0.453, 0.51, 0.276, -s * 0.12)
    if (kind === 1 || kind === 5) {
      const hair = kind === 5 ? white : '#73391d'
      for (let j = 0; j < 4; j++)
        ball(
          hair,
          s * (0.14 + 0.19 * j),
          2.325 - 0.04 * j,
          0.47 - 0.018 * j,
          0.207,
          0.19,
          0.16,
        )
      ball(hair, s * 0.76, 2.07, 0.31, 0.108, 0.207, 0.11)
    }
    if (kind === 5)
      for (let j = 0; j < 5; j++)
        ball(
          white,
          s * j * 0.144,
          1.24 + j * j * 0.022,
          0.453,
          0.213,
          0.233,
          0.185,
        )
  }
  if ([0, 2, 5].includes(kind)) ball(white, 0, 1.73, 0.659, 0.407, 0.284, 0.181)
  if (kind === 4) ball('#ff8224', 0, 1.85, 0.78, 0.109, 0.106, 0.23)
  else if (kind === 3) ball('#ff9b0e', 0, 1.84, 0.77, 0.144, 0.085, 0.133)
  else if (kind !== 1)
    ball(
      kind === 0 ? '#d80d31' : kind === 5 ? '#fa8576' : dark,
      0,
      1.867,
      0.83,
      kind === 0 ? 0.178 : 0.13,
      kind === 0 ? 0.146 : 0.093,
      0.116,
    )
  const mz = [0, 2, 5].includes(kind) ? 0.831 : 0.718
  cord(
    dark,
    [
      [-0.106, 1.71, mz - 0.008],
      [0, 1.71 + (sad ? 0.04 : happy ? -0.09 : -0.045), mz],
      [0.106, 1.71, mz - 0.008],
    ],
    0.019,
  )
  for (const s of [-1, 1]) {
    const x = s * 0.324,
      z = kind === 3 ? 0.745 : 0.698
    ball(
      rose,
      s * 0.493,
      1.777,
      kind === 3 ? 0.704 : 0.612,
      0.102,
      0.049,
      0.043,
    )
    if (sleepy || happy || (face === 3 && s === 1))
      cord(
        dark,
        [
          [x - 0.08, 1.98, z],
          [x, 1.98 + (sleepy ? -0.05 : 0.066), z + 0.025],
          [x + 0.08, 1.98, z],
        ],
        0.024,
      )
    else {
      ball('#221526', x, 1.99, z, 0.079, 0.114, 0.066)
      ball('#ffffff', x - 0.021, 2.034, z + 0.06, 0.022, 0.025, 0.016)
    }
    if (face === 1 || face === 2) {
      if (face === 2) ball('#302944', x, 1.99, 0.804, 0.19, 0.148, 0.04)
      shape(
        new T.TorusGeometry(0.194, 0.023, 10, 36),
        face === 1 ? gold : dark,
        x,
        1.99,
        0.81,
      )
      cord(
        face === 1 ? gold : dark,
        [
          [s * 0.52, 2, 0.81],
          [s * 0.795, 2, 0.32],
          [s * 0.872, 2, 0],
        ],
        0.02,
      )
    }
    if (face === 4)
      ball('#653328', s * 0.127, 1.775, 0.9, 0.16, 0.065, 0.056, -s * 0.14)
  }
  if (face === 1 || face === 2)
    cord(
      face === 1 ? gold : dark,
      [
        [-0.13, 2, 0.82],
        [0, 2.04, 0.85],
        [0.13, 2, 0.82],
      ],
      0.022,
    )
  if (hat === 1 || hat === 2) {
    for (let j = 0; j < 16; j++) {
      const t = j / 16
      ball(
        color,
        0.41 * t * t,
        2.475 + t * 0.63 - t * t * t * 0.265,
        -0.07,
        0.745 * (1 - t * 0.84),
        0.155,
        0.662 * (1 - t * 0.82),
      )
    }
    ball(white, 0.51, 2.858, 0.11, 0.168, 0.168, 0.168)
    ball(hat === 1 ? white : color, 0, 2.48, 0, 0.847, 0.156, 0.796)
    if (hat === 2) star(0, 2.46, 0.747, 0.106)
  }
  if (hat === 3) {
    shape(new T.CylinderGeometry(0.42, 0.36, 0.577, 36), dark, 0, 2.789, 0)
    ball(dark, 0, 2.535, 0, 0.74, 0.075, 0.68)
    shape(new T.CylinderGeometry(0.39, 0.375, 0.148, 36), color, 0, 2.632, 0)
    star(0.11, 2.646, 0.383, 0.075)
  }
  if (hat === 6) {
    ball(gold, 0, 2.822, 0, 0.65, 0.068, 0.6)
    star(0, 2.89, 0.525, 0.18)
  }
  if (hat === 7) {
    ball('#62e6ff', 0, 2.53, 0, 0.78, 0.12, 0.7)
    for (let j = -2; j <= 2; j++)
      shape(
        new T.ConeGeometry(0.15, 0.59 - Math.abs(j) * 0.1, 5),
        j % 2 ? white : '#78dafa',
        j * 0.25,
        2.77,
        0.42 - j * j * 0.055,
      )
    star(0, 2.59, 0.68, 0.12)
  }
  if (hat === 5) {
    shape(new T.CylinderGeometry(0.485, 0.4, 0.216, 36), gold, 0, 2.662, 0)
    for (let j = 0; j < 7; j++) {
      const a = (j * 2 * Math.PI) / 7,
        x = Math.sin(a) * 0.407,
        z = Math.cos(a) * 0.407
      shape(new T.ConeGeometry(0.18, 0.32, 10), gold, x, 2.864, z)
      ball(color, x, 3.025, z, 0.057, 0.057, 0.057)
    }
  }
  if (item === 1) {
    for (let j = 0; j < 12; j++)
      ball(
        j % 2 ? '#fa3251' : white,
        0.975,
        0.61 + j * 0.067,
        0.28,
        0.065,
        0.069,
        0.065,
      )
    for (let j = 0; j < 9; j++) {
      const a = (j * Math.PI) / 8
      ball(
        j % 2 ? '#fa3251' : white,
        1.105 - 0.13 * Math.cos(a),
        1.389 + 0.13 * Math.sin(a),
        0.28,
        0.065,
        0.065,
        0.065,
      )
    }
  }
  if (item === 2) {
    cube('#d92546', 0.91, 0.956, 0.39, 0.455, 0.387, 0.4)
    cube(gold, 0.91, 0.956, 0.398, 0.087, 0.4, 0.412)
    cube(gold, 0.91, 1, 0.4, 0.462, 0.056, 0.414)
    for (const s of [-1, 1])
      ball(gold, 0.91 + s * 0.092, 1.196, 0.407, 0.11, 0.064, 0.071, s * 0.39)
  }
  if (item === 3) {
    cord(
      gold,
      [
        [0.96, 0.6, 0.35],
        [0.96, 1.47, 0.35],
      ],
      0.028,
    )
    star(0.96, 1.51, 0.36, 0.23)
  }
  if (item === 4) {
    ball(gold, 0.947, 0.895, 0.336, 0.19, 0.2, 0.19)
    ball(gold, 0.947, 0.765, 0.336, 0.232, 0.053, 0.213)
    ball(dark, 0.947, 0.714, 0.336, 0.059, 0.059, 0.059)
  }
  if (live) {
    scene.remove(root)
    return { root, arms, feet, extra, item }
  }
  renderer.render(scene, camera)
  scene.remove(root)
  for (const g of extra) g.dispose()
  return renderer.domElement
}
const cache = new Map()
function portrait(code = '001000', mood = '') {
  const key = code + mood
  if (!cache.has(key)) {
    const el = renderToy(code, -0.14, mood)
    if (!el)
      return (
        '<img class="toy ' +
        mood +
        '" alt="' +
        names[+code[0]] +
        '" src="/fallback/' +
        code.slice(0, 2) +
        '.webp">'
      )
    const c = document.createElement('canvas')
    c.width = 180
    c.height = 200
    c.getContext('2d').drawImage(el, 0, 0, 180, 200)
    if (cache.size >= 100) cache.delete(cache.keys().next().value)
    cache.set(key, c.toDataURL('image/webp', 0.91))
  }
  return (
    '<img class="toy ' +
    mood +
    '" alt="' +
    names[+code[0]] +
    '" src="' +
    cache.get(key) +
    '">'
  )
}
let stopStage = () => {}
function stage(nodes) {
  stopStage()
  if (!nodes?.length || broken || nodes.length > 12) return
  const actors = nodes.map((el) => renderToy(el.dataset.toy, 0, '', true))
  if (broken) return
  const layer = document.createElement('canvas'),
    ctx = layer.getContext('2d')
  layer.className = 'stage3d'
  const cam = camera.clone()
  const wrap = nodes[0].closest('.floor')
  wrap.append(layer)
  const light = new T.PointLight(0xffa45b, 16, 13)
  scene.add(light)
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  actors.forEach((a) => scene.add(a.root))
  const started = performance.now()
  let frame,
    last = -100,
    box,
    slots
  function layout() {
    box = wrap.getBoundingClientRect()
    if (!box.width || !box.height) return
    const scale = Math.min(1.5, 1600 / box.width)
    layer.width = Math.round(box.width * scale)
    layer.height = Math.round(box.height * scale)
    renderer.setSize(layer.width, layer.height, false)
    slots = nodes.map((el) => el.querySelector('img').getBoundingClientRect())
    last = -100
  }
  const resize = new ResizeObserver(layout)
  resize.observe(wrap)
  layout()
  function tick(ms) {
    frame = requestAnimationFrame(tick)
    if (broken) {
      stopStage()
      return
    }
    if (
      !slots ||
      ms - last < 1000 / (actors.length > 6 ? 16 : 27) ||
      (!motion && last >= 0)
    )
      return
    last = ms
    const t = motion ? ms / 1000 : 0,
      unit = slots[0].height / 3.54
    if (!unit) return
    const width = box.width / unit,
      height = box.height / unit
    cam.left = -width / 2
    cam.right = width / 2
    cam.top = height / 2
    cam.bottom = -height / 2
    cam.position.set(0, 0.72, 8)
    cam.lookAt(0, 0, 0)
    cam.updateProjectionMatrix()
    light.position.set(width * 0.48, 1, 2)
    actors.forEach(({ root, arms, feet, item }, i) => {
      const b = slots[i],
        x = (b.left + b.width / 2 - box.left) / unit - width / 2,
        y = height / 2 - (b.bottom - box.top) / unit
      const phase = t + i * 3.1,
        pace = Math.sin(phase * 4.5),
        walk = Math.max(0, Math.sin(phase * 0.94))
      const wave = motion ? Math.pow(Math.max(0, Math.cos(phase * 1.05)), 5) : 0
      const hit = Math.max(0, 1 - (ms - (nodes[i].hitAt ?? -2000)) / 580)
      const waveAt = Math.max(0, 1 - (ms - (nodes[i].waveAt ?? -2000)) / 900)
      const entrance = nodes[i].classList.contains('newGuest')
        ? Math.max(0, 1 - (ms - started) / 740)
        : 0
      const step = motion ? Math.cos(phase * 0.94) * 0.21 : 0
      root.position.set(
        x + step + Math.sign(x || 1) * 1.8 * entrance ** 2,
        y +
          0.13 +
          Math.sin(hit * 3.14) * 0.24 +
          Math.sin(entrance * 3.14) * 0.26 +
          Math.abs(pace) * walk * 0.085 +
          0.027 * Math.sin(phase * 3),
        0,
      )
      root.rotation.y = Math.sin(phase * 0.91) * 0.32 - Math.sign(x) * 0.13
      root.rotation.z =
        hit * 0.45 * Math.sin(hit * 10) + 0.035 * Math.sin(phase * 2.4)
      arms[0].rotation.z =
        -0.16 -
        Math.max(wave, waveAt, entrance) * (1.9 + 0.38 * Math.sin(phase * 14))
      if (!item) arms[1].rotation.z = 0.15 + 0.13 * Math.cos(phase * 3)
      feet.forEach((f, j) => {
        f.rotation.x = (j ? 1 : -1) * pace * walk * 0.78
        f.position.y = 0.38 + Math.max(0, (j ? 1 : -1) * pace) * walk * 0.15
      })
    })
    renderer.render(scene, cam)
    ctx.clearRect(0, 0, layer.width, layer.height)
    ctx.drawImage(renderer.domElement, 0, 0)
    wrap.classList.add('live')
  }
  frame = requestAnimationFrame(tick)
  stopStage = () => {
    stopStage = () => {}
    cancelAnimationFrame(frame)
    resize.disconnect()
    layer.remove()
    wrap.classList.remove('live')
    scene.remove(light)
    for (const a of actors) {
      scene.remove(a.root)
      for (const g of a.extra) g.dispose()
    }
    renderer.setSize(360, 400, false)
  }
}
window.toys = { portrait, renderToy, names, palette, icons, stage }
