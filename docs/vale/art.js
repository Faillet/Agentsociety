// Painted sprites. Local coordinates are in world pixels, with the origin at the foot.
import { plots, river, width } from './sim.js'
let c, r
export const random = (seed) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
const range = (a, b) => a + (b - a) * r(),
  pick = (a) => a[Math.floor(r() * a.length)],
  TAU = 2 * Math.PI
function fill(f, s, w) {
  if (f) {
    c.fillStyle = f
    c.fill()
  }
  if (s) {
    c.strokeStyle = s
    c.lineWidth = w || 1
    c.stroke()
  }
}
function ellipse(x, y, a, b, f, s, w, t = 0) {
  c.beginPath()
  c.ellipse(x, y, a, b, t, 0, TAU)
  fill(f, s, w)
}
function poly(p, f, s, w) {
  c.beginPath()
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
  c.closePath()
  fill(f, s, w)
}
function line(s, w, ...p) {
  c.beginPath()
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
  fill(null, s, w)
}
function box(x, y, a, b, f) {
  c.fillStyle = f
  c.fillRect(x, y, a, b)
}
function grad(x, y, X, Y, ...colors) {
  let g = c.createLinearGradient(x, y, X, Y)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  return g
}
function shadow(x, y, w, h, opacity = 0.6) {
  c.save()
  c.translate(x, y)
  c.scale(w, h)
  let g = c.createRadialGradient(0, 0, 0.03, 0, 0, 1)
  g.addColorStop(0, 'rgba(22,40,23,' + opacity + ')')
  g.addColorStop(1, '#172a2100')
  ellipse(0, 0, 1, 1, g)
  c.restore()
}
const cache = new Map()
function sprite(key, w, h, scale, fun, bottom = 0) {
  if (cache.has(key)) return cache.get(key)
  const cn = document.createElement('canvas'),
    prev = c,
    pr = r
  cn.width = Math.ceil(w * scale)
  cn.height = Math.ceil(h * scale)
  c = cn.getContext('2d')
  c.scale(scale, scale)
  c.translate(w / 2, h - bottom)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  r = random(555 + key.length * 567 + key.charCodeAt(key.length - 1) * 11)
  fun()
  c = prev
  r = pr
  const item = (ctx, x, y, k = 1) => ctx.drawImage(cn, x - (w * k) / 2, y - (h - bottom) * k, w * k, h * k)
  cache.set(key, item)
  return item
}
function rock(x, y, s) {
  shadow(x + 3, y + 1, s * 1.6, s * 0.55)
  c.save()
  c.translate(x, y)
  c.scale(s, s * range(0.75, 1.3))
  poly(
    [-1, 0, -0.8, -0.65, -0.35, -1, 0.43, -0.97, 0.94, -0.53, 1, 0, 0.4, 0.18, -0.5, 0.15],
    '#60646a',
    '#464e43',
    0.04,
  )
  poly([-1, 0, -0.8, -0.65, -0.35, -1, 0.43, -0.97, 0.31, -0.42, -0.45, 0.1], '#a2a294')
  poly([-0.8, -0.65, -0.35, -1, 0.43, -0.97, 0.22, -0.72, -0.3, -0.55], '#d2cdb4')
  poly([-0.46, 0.1, 0.22, -0.72, 0.94, -0.53, 0.39, 0.18], '#84888a')
  c.restore()
}
function pine(kind) {
  const pal = [
    ['#133e36', '#1c5641', '#2c7150', '#4c8f49', '#8db748'],
    ['#113b40', '#145444', '#236c57', '#398456', '#78aa55'],
    ['#254423', '#355c26', '#57802b', '#7da22f', '#b7c846'],
  ][kind]
  box(-4, -38, 8, 40, '#533923')
  box(-3, -38, 2, 38, '#9b6434')
  for (let j = 0; j < 5; j++) {
    const y = -15 - j * 15,
      w = 33 - j * 4
    for (let k = 0; k < 16; k++) {
      const a = k * 2.35,
        t = Math.cos(a) * w,
        Y = y + Math.sin(a) * w * 0.36
      const p = [
        -j - 1,
        y - 38 - (k % 6),
        t * 0.84,
        Y - 9,
        t,
        Y,
        t * 0.68,
        Y - 4,
        t * 0.51,
        Y + 2,
        t * 0.25,
        Y - 1,
        0,
        Y + 6,
        -t * 0.18,
        Y - 8,
      ]
      poly(p, pal[k < 6 ? 0 : t > 0 ? 1 : 2])
    }
    for (let k = 0; k < 27; k++) {
      const t = range(-w, w),
        Y = y - 30 + (Math.abs(t) / w) * 30 + range(-4, 6)
      poly(
        [-3, Y - 11, t * 0.84, Y - 9, t, Y, t * 0.6, Y - 3, t * 0.45, Y + 3],
        pal[t > 4 ? pick([1, 1, 2]) : pick([2, 3, 3, j >= 2 ? 4 : 3])],
      )
    }
  }
  poly([-3, -123, 1, -101, -5, -93, -12, -90], pal[3])
}
function leaves(x, y, s, p) {
  ellipse(x, y, s, s * 0.83, p[0])
  for (let i = 0; i < 36; i++) {
    const a = i * 2.4,
      l = Math.sqrt(r()) * s,
      dx = Math.sin(a) * l,
      dy = Math.cos(a) * l * 0.76
    ellipse(x + dx, y + dy, s * 0.34, s * 0.29, p[dy + 0.5 * dx > s * 0.05 ? 0 : 1])
  }
  for (let i = 0; i < 95; i++) {
    const a = i * 2.4,
      l = Math.sqrt(r()) * s,
      dx = Math.sin(a) * l,
      dy = Math.cos(a) * l * 0.81
    ellipse(
      x + dx,
      y + dy - s * 0.16,
      s * range(0.06, 0.22),
      s * range(0.07, 0.16),
      p[Math.min(4, Math.max(1, Math.floor(2 - ((dy + dx * 0.6) / s) * 1.8 + r())))],
      null,
      0,
      -0.45,
    )
  }
}
const green = ['#21562e', '#3b772d', '#65982a', '#98b931', '#c6d948']
function oak(kind) {
  const p = [
    green,
    ['#324b26', '#606c21', '#9f991f', '#dbb934', '#f7db57'],
    ['#184f38', '#267239', '#489338', '#72b939', '#a8d84b'],
    ['#643925', '#ac4b20', '#d37223', '#ef992c', '#ffc64b'],
  ][kind]
  line('#533b24', 9, 0, 0, 1, -49)
  line('#936136', 3, -3, -5, -3, -35, -16, -53)
  line('#4a341f', 5, 0, -23, 18, -48)
  ;[
    [2, -73, 30],
    [-20, -51, 20],
    [19, -52, 21],
    [-9, -68, 23],
    [0, -51, 20],
    [-7, -81, 19],
  ].forEach(([x, y, a]) => leaves(x, y, a, p))
}
function vegetation(i) {
  return sprite(
    'tree' + i,
    104,
    151,
    1.35,
    () => (i < 6 ? pine(i % 3) : i < 10 ? oak(i - 6) : i < 13 ? leaves(0, -9, 14, green) : rock(0, 0, 17)),
    14,
  )
}
export const bridgeY = 101
const W = 2440,
  H = 1790
function roadPoints(a, b) {
  let [x, y] = a,
    [X, Y] = b
  const p = [],
    n = Math.ceil(Math.hypot(X - x, Y - y) / 5)
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      f = Math.sin(t * Math.PI) * 0.11
    p.push([x + (X - x) * t + (Y - y) * f, y + (Y - y) * t - (X - x) * f])
  }
  return p
}
export const door = (i) => [plots[i][0] - 8, plots[i][1] + (i === 0 ? 38 : 29)]
const roadLinks = [
  [0, 1],
  [0, 2],
  [0, 4],
  [0, 3],
  [1, 5],
  [2, 5],
  [3, 4],
  [1, 6],
  [6, 3],
  [1, 7],
  [1, 9],
  [7, 9],
  [5, 9],
  [2, 8],
  [4, 8],
  [2, 10],
  [5, 10],
  [3, 11],
  [6, 11],
  [9, 12],
  [12, 13],
  [12, 14],
  [12, 15],
  [15, 16],
  [15, 17],
  [14, 18],
  [15, 19],
  [20, 21],
  [21, 22],
  [21, 23],
  [20, 24],
  [20, 25],
  [22, 26],
  [20, 27],
  [7, 28],
  [6, 29],
  [11, 30],
  [28, 31],
  [13, 32],
  [32, 33],
  [30, 34],
  [34, 35],
  [8, 36],
  [10, 37],
  [36, 38],
  [18, 39],
  [17, 40],
  [23, 41],
  [22, 42],
  [22, 43],
]
let left = river(bridgeY) - 21,
  right = river(bridgeY) + width(bridgeY) + 21
export const edges = [
  ...roadLinks.map(([a, b]) => [a, b, roadPoints(door(a), door(b))]),
  [
    4,
    20,
    [...roadPoints(door(4), [left, bridgeY]), [right, bridgeY], ...roadPoints([right, bridgeY], door(20))],
  ],
]
function road(p, w) {
  for (const [color, d] of [
    ['#84793966', 6],
    ['#bc994f', 2],
    ['#e3bf78', 0],
    ['#f5d992', -7],
  ]) {
    c.beginPath()
    for (const t of p) c.lineTo(...t)
    fill(null, color, w + d)
  }
  for (let j = 0; j < p.length * 6; j++) {
    const [x, y] = pick(p)
    ellipse(
      x + range(-0.59, 0.59) * w,
      y + range(-0.48, 0.48) * w,
      range(0.7, 3.8),
      range(0.4, 1.5),
      pick(['#b27b3f70', '#fce2a990', '#fff3b965', '#ab793959']),
    )
  }
}
export function landscape(seed) {
  const cn = document.createElement('canvas')
  cn.width = W
  cn.height = H
  c = cn.getContext('2d', { alpha: false })
  c.translate(W / 2, H / 2)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  r = random(seed)
  box(-1220, -895, W, H, '#7eb844')
  for (let i = 0; i < 3600; i++) {
    let x = range(-1220, 1220),
      y = range(-895, 895),
      v = range(22, 155),
      g = c.createRadialGradient(x, y, 0, x, y, v)
    g.addColorStop(0, pick(['#43883b88', '#497f2588', '#f1dc4877', '#f7ec6188', '#93cb3d88']))
    g.addColorStop(1, '#97bc3400')
    ellipse(x, y, v, v, g)
  }
  for (let i = 0; i < 49000; i++) {
    const x = range(-1220, 1220),
      y = range(-895, 895),
      t = range(1, 4)
    ellipse(x, y, t * 1.3, t * 0.47, pick(['#5a902b75', '#39752f48', '#ebed7277', '#d7ec4388', '#adcf4b']))
    if (i % 5 === 0)
      for (let j = -1; j < 2; j++)
        line(j === 1 ? '#e7ee7199' : '#578d28a3', 1.4, x + j * 2, y, x + j * 4, y - r() * 6)
    if (i % 69 === 0) {
      const f = pick(['#fff9ce', '#ffd342', '#fff1e0', '#ffd641', '#f97c39'])
      for (let j = 0; j < 10; j++) {
        let a = x + range(-20, 20),
          b = y + range(-10, 10)
        ellipse(a, b, 2, 1.7, '#51772e')
        ellipse(a, b - 2, 1.85, 1.45, f)
      }
    }
  }
  const trees = []
  for (let i = 0; i < 4000; i++) {
    const x = range(-1210, 1210),
      y = range(-880, 880),
      z = river(y),
      l = Math.min(...plots.map(([a, b]) => Math.hypot((x - a) * 0.85, y - b)))
    if ((x > z - 25 && x < z + width(y) + 28) || l < 77 || (Math.abs(y - bridgeY) < 65 && x > 260 && x < 750))
      continue
    if (Math.hypot(x, y * 1.35) < 360 && r() < 0.71) continue
    if (trees.some((t) => Math.hypot(x - t.x, (y - t.y) * 1.4) < 31)) continue
    const id = pick([0, 1, 1, 3, 0, 2, 6, 6, 6, 8, 7, 8, 9, 10, 11, 13]),
      size = range(0.64, 1.42)
    if (
      plots.some(([a, b]) => Math.abs(a - x) < 71 + size * 35 && y > b && y - b < 119 * size) ||
      edges.some(([, , p]) => p.some(([a, b]) => Math.abs(x - a) < 19 && Math.abs(y - b) < 12))
    )
      continue
    shadow(x + 12, y + 4, 73 * size, 36 * size, 0.68)
    trees.push({ x, y, id, size })
  }
  for (const [i, j, p] of edges) road(p, i < 6 && j < 7 ? 23 : 14)
  for (let i = 0; i < 5; i++) {
    const [x, y] = door(i)
    ellipse(x, y - 9, i ? 44 : 86, i ? 20 : 34, '#dfba70')
    for (let j = 0; j < 120; j++) {
      const a = r() * TAU,
        d = Math.sqrt(r()) * (i ? 42 : 82)
      ellipse(
        x + Math.cos(a) * d,
        y - 9 + Math.sin(a) * d * 0.39,
        range(1.5, 6),
        range(1, 3),
        pick(['#dfb067', '#f9d690', '#bb9056', '#f3c782']),
      )
    }
  }
  for (let y = -895; y < 895; y++) {
    const x = river(y),
      w = width(y),
      j = Math.sin(y / 7) * 3 + r() * 2
    box(x - 12 + j, y, w + 23, 1, '#749039')
    box(x - 8 + j, y, w + 16, 1, '#a67e48')
    box(x - 6 + j, y, w + 13, 1, '#edcc87')
    box(
      x + j,
      y,
      w,
      1,
      grad(
        x,
        y,
        x + w,
        y,
        '#b0e8c3',
        '#45d1c0',
        '#21baca',
        '#1599bd',
        '#1291b6',
        '#1cb2c3',
        '#55d5bb',
        '#c1efc8',
      ),
    )
    if (r() < 0.7) box(x + j + r() * 4, y, w * 0.035, 1, '#e3fff4')
  }
  for (let i = 0; i < 5300; i++) {
    const y = range(-895, 895),
      x = river(y),
      w = width(y)
    ellipse(
      x + r() * w,
      y,
      range(2, 22),
      range(0.45, 2),
      pick(['#ffffff40', '#007fa438', '#75fffa5c', '#01769e25']),
      null,
      0,
      -0.07,
    )
    if (i % 13 === 0) {
      let a = x + (r() < 0.5 ? 0 : w) + range(-24, 18)
      if (Math.abs(y - bridgeY) > 30) {
        if (i % 3 === 0) rock(a, y, range(4, 16))
        else
          for (let j = 0; j < 7; j++)
            line(
              pick(['#62902b', '#347442', '#98b839']),
              2,
              a + r() * 9,
              y,
              a + range(-6, 13),
              y - range(2, 18),
            )
      }
    }
  }
  const y = bridgeY
  shadow((left + right) / 2, y + 12, 160, 40)
  for (let x = left; x < right; x += 9) {
    const h = Math.sin(((x - left) / (right - left)) * Math.PI) * 9
    box(x, y - 22 - h, 9.5, 52, '#61402e')
    box(x, y - 22 - h, 8.5, 44, pick(['#ad6a36', '#c88747', '#d29451']))
    box(x, y - 22 - h, 1.4, 44, '#fac575')
  }
  for (const d of [-22, 22]) {
    for (let i = 0; i <= 10; i++) {
      const x = left + ((right - left) * i) / 10,
        Y = y + d - Math.sin(i * 0.314) * 9
      box(x - 4, Y - 21, 8, 28, '#62422e')
      ellipse(x, Y - 21, 4.5, 2.4, '#ffcb7a')
      if (i) line('#693a21', 4, x - (right - left) / 10, Y - 13, x, Y - 15)
    }
  }
  return {
    trees: trees.map((t) => ({ ...t, paint: vegetation(t.id) })),
    draw: (ctx) => ctx.drawImage(cn, -W / 2, -H / 2),
  }
}
const timber = '#643620',
  dark = '#422b23',
  cream = '#ffe2a6'
const roofs = [
  ['#96301e', '#bc4020', '#da5124', '#f47533', '#ff9e43'],
  ['#1b3853', '#28516b', '#346883', '#4b8797', '#7ab5b7'],
  ['#784122', '#a76929', '#cd872c', '#eba737', '#ffce59'],
  ['#61202a', '#982839', '#b13538', '#da4942', '#ff8651'],
]
function windowAt(x, y, w, h) {
  box(x - 2, y - 2, w + 4, h + 4, timber)
  box(x, y, w, h, grad(x, y, x, y + h, '#262632', '#7e4c27', '#ffc049'))
  box(x + w / 2 - 1, y, 1.8, h, '#cc8541')
  box(x, y + h * 0.54, w, 1.5, '#dc9c53')
  box(x - 4, y + h + 1, w + 8, 3, dark)
}
function house(x, y, w, h, theme = 0, style = 0) {
  c.save()
  c.translate(x, y)
  const p = roofs[theme],
    a = -w * 0.54,
    b = w * 0.11,
    d = w * 0.54,
    u = w * 0.158,
    v = -w * 0.055,
    m = (b + d) / 2,
    L = h + w * 0.3
  const wall = style === 2 ? '#c9b8a0' : cream
  shadow(6, 0, w * 0.83, w * 0.27, 0.92)
  poly([a, 0, b, u, d, v, d, v - h, b, u - h, a, -h], wall, dark, 2.4)
  poly([b, u, d, v, d, v - h, b, u - h], style === 2 ? '#96847a' : '#d59450')
  poly([a, 0, b, u, d, v, d, v - 8, b, u - 8, a, -8], '#836454', dark, 1.5)
  for (let i = 0; i < 42; i++) {
    const X = range(a, d - 6),
      Y = range(3, h - 2)
    box(
      X,
      (X < b ? (X - a) * 0.243 : u - (X - b) * 0.495) - Y,
      range(2, 7),
      2.6,
      X < b ? '#ad673433' : '#67332044',
    )
  }
  for (let X of [a, b, d]) {
    const Y = X === a ? 0 : X === b ? u : v
    line(dark, w * 0.041, X, Y, X, Y - h)
    line('#99602e', 1.3, X - 1, Y - 1, X - 1, Y - h)
  }
  c.save()
  c.transform(1, 0.243, 0, 1, a, 0)
  const f = b - a
  for (const Y of [-h + 2, -h + 6, -9]) line(timber, 3, 0, Y, f, Y)
  if (h > 44) {
    const mid = -h * 0.51
    line(timber, 4, 0, mid, f, mid)
    for (let j = 0; j < 3; j++) {
      line(timber, 2, (f * j) / 3, mid, (f * j) / 3, -h)
      windowAt((f * (j + 0.5)) / 3 - 5, -h + 10, 10, h * 0.24)
    }
  }
  const ht = Math.min(h * 0.69, 27),
    dw = w * 0.176
  box(f * 0.5 - dw * 0.5, -ht, dw, ht, dark)
  ellipse(f * 0.5, -ht + 2, dw * 0.5, dw * 0.34, dark)
  box(f * 0.5 - dw * 0.5 + 2, -ht + 2, dw - 4, ht - 1, '#975026')
  for (let j = -1; j < 2; j++) box(f * 0.5 + j * dw * 0.2, -ht + 3, 1, ht - 3, '#562d1b')
  box(f * 0.5 - dw * 0.45, -ht * 0.72, dw * 0.9, 2.7, dark)
  ellipse(f * 0.5 + dw * 0.24, -ht * 0.4, 1.4, 1.4, '#ffcb52')
  for (let t of [0.18, 0.82]) windowAt(f * t - w * 0.05, -ht * 0.95, w * 0.1, ht * 0.48)
  box(f * 0.5 - dw * 0.76, -1, dw * 1.52, 4, '#b19169')
  c.restore()
  c.save()
  c.transform(1, -0.495, 0, 1, b, u)
  line(timber, 3, 1, -h + 3, d - b, -h + 3)
  for (let j of [0.28, 0.7]) windowAt((d - b) * j - 4, -h * 0.65, w * 0.092, h * 0.32)
  if (style === 1) for (let i = 0; i < 6; i++) line(timber, 2, i * 7, -h, i * 7, 0)
  c.restore()
  const ry = (u + v) / 2 - L
  poly([b, u - h, m, ry, d, v - h], '#e9b261', dark, 3)
  line(timber, 3, b, u - h, d, v - h)
  line(timber, 3, m, ry, m, (u + v) * 0.5 - h)
  ellipse(m, (u + v) * 0.5 - h - w * 0.092, w * 0.041, w * 0.048, dark)
  poly([m, ry, d + 7, v - h + 5, d + 7, v - h, m + 1, ry - 3], p[0], dark, 2)
  const A = a - 7,
    B = b + 5,
    Y = -h + 4,
    Z = u - h + 4
  poly([A, Y, B, Z, m, ry, m - f, ry - u], p[1], dark, 4)
  const rows = Math.max(5, Math.round(w / 17))
  for (let i = 0; i < rows; i++) {
    const t = i / rows,
      t2 = (i + 1) / rows,
      X = A + (m - f - A) * t,
      T = Y + (ry - u - Y) * t,
      F = (B - A) * (1 - t) + f * t
    const X2 = A + (m - f - A) * t2,
      T2 = Y + (ry - u - Y) * t2,
      F2 = (B - A) * (1 - t2) + f * t2
    for (let j = 0; j < 9; j++) {
      const z = j / 9,
        e = (j + 1) / 9
      poly(
        [X + F * z, T + u * z, X + F * e, T + u * e, X2 + F2 * e, T2 + u * e, X2 + F2 * z, T2 + u * z],
        p[pick([1, 2, 2, 2, 3, 3])],
        p[0],
        0.85,
      )
      line(p[4], 1, X + F * z, T + u * z - 1, X + F * e - 1, T + u * e - 1)
    }
  }
  line(p[0], 5, m - f, ry - u, m, ry, B, Z)
  line(p[4], 2.7, m - f, ry - u - 2, m, ry - 2, B, Z - 3)
  if (w >= 95) {
    for (const t of [0.25, 0.72]) {
      const X = a + f * t + 6,
        Y = -h - w * 0.05 + u * t
      box(X - 7, Y - 14, 15, 16, wall)
      windowAt(X - 3, Y - 11, 6, 9)
      poly([X - 11, Y - 12, X, Y - 24, X + 11, Y - 8, X + 6, Y - 10, X, Y - 17], p[2], p[0], 2.5)
    }
  }
  if (!style) {
    const X = a + f * 0.42,
      Y = ry - u - 18
    box(X, Y, 10, 26, '#6f4535')
    box(X, Y, 6, 26, '#bb7951')
    box(X - 2, Y, 14, 5, dark)
    box(X - 2, Y - 1, 14, 2, '#d68a56')
  }
  c.restore()
}
function tower(x, y, h, w, p, light = false) {
  c.save()
  c.translate(x, y)
  shadow(0, 0, w, 0.27 * w)
  poly(
    [-w * 0.48, 0, -w * 0.4, -h, w * 0.4, -h, w * 0.48, 0, 0, 6],
    grad(-w / 2, 0, w / 2, 0, '#e1ba86', '#fff2c6', '#c68e58', '#946546'),
    dark,
    2,
  )
  for (let j = 0; j < 36; j++) box(range(-w * 0.36, w * 0.3), -r() * h, w * 0.12, 3, '#90543536')
  for (const a of [-h + 2, -h + 27, -4]) {
    box(-w * 0.49, a, w * 0.98, 5, timber)
    box(-w * 0.49, a, w * 0.98, 1, '#fac970')
  }
  for (let a of [-0.26, 0, 0.26]) windowAt(a * w - w * 0.06, -h + 11, w * 0.12, 14)
  if (light) box(-w * 0.31, -h + 10, w * 0.62, 14, '#ffd44a')
  for (let j = 0; j < 5; j++) {
    const b = w * (0.62 - j * 0.113),
      Y = -h - j * w * 0.166
    poly([-b, Y, 0, Y + b * 0.25, b, Y, 0, Y - w * 0.36], p[1], dark, 1.4)
    poly([-b, Y, -b * 0.25, Y + b * 0.16, 0, Y - w * 0.36], p[3])
    line(p[4], 1.2, -b, Y, 0, Y + b * 0.25, b, Y)
  }
  ellipse(0, -h - w * 0.93, 3, 4, '#ffcf65', timber, 1)
  c.restore()
}
function fence(x, y, X, Y, n) {
  for (let d of [4, 11]) {
    line('#774122', 3, x, y - d, X, Y - d)
    line('#f2b760', 1, x, y - d - 1.6, X, Y - d - 1.6)
  }
  for (let j = 0; j <= n; j++) {
    const t = j / n,
      A = x + (X - x) * t,
      B = y + (Y - y) * t
    box(A - 2, B - 16, 4, 17, '#724122')
    box(A - 2, B - 16, 2, 15, '#cd8942')
    ellipse(A, B - 16, 2.6, 1.2, '#fadb8d')
  }
}
function wheat(x, y) {
  poly([x, y, x + 72, y + 14, x + 114, y - 7, x + 43, y - 22], '#ad662d', timber, 1)
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 27; j++) {
      const X = x + 43 - i * 4.5 + j * 2.7,
        Y = y - 22 + i * 2.3 + j * 0.52,
        H = range(6, 16)
      line(pick(['#e89a23', '#ffcc32', '#ebad2e']), 1.7, X, Y, X + 2, Y - H)
      ellipse(X + 2, Y - H, 1.4, 3.8, pick(['#ffe374', '#f5bd1e', '#fff284']), null, 0, 0.34)
    }
  fence(x - 1, y + 1, x + 72, y + 16, 4)
}
function crates(x, y, n) {
  for (let j = 0; j < n; j++) {
    let a = x + j * 12,
      b = y + (j % 2) * 2
    box(a, b - 11, 12, 12, dark)
    box(a + 1, b - 10, 10, 10, '#b7682d')
    line('#eeaa51', 1.5, a + 1, b - 1, a + 10, b - 10)
    box(a, b - 12, 12, 2, '#ffc571')
  }
}
function stall(x, y) {
  box(x, y - 28, 3, 31, timber)
  box(x + 41, y - 28, 3, 31, timber)
  box(x, y - 9, 43, 12, '#8e4d27')
  for (let i = 0; i < 7; i++) {
    const f = i % 2 ? '#ffebba' : '#ca3420'
    box(x + i * 6 - 1, y - 30, 6.5, 12, f)
    ellipse(x + i * 6 + 2, y - 18, 3.2, 3.5, f)
    ellipse(x + i * 6 + 2, y - 10, 3.5, 2.5, pick(['#ffba19', '#eb4d25', '#99be21']))
  }
}
export function building(id, level = 1) {
  return sprite(
    id + '-' + level,
    300,
    285,
    1.8,
    () => {
      shadow(10, 0, 114, 39, 0.82)
      if (level === 0) {
        fence(-59, -16, 11, 2, 5)
        fence(11, 2, 65, -21, 4)
        fence(-59, -16, -42, -40, 2)
        for (let a of [-44, -3, 44]) box(a, -61, 5, 59, timber)
        line('#bd793a', 5, -44, -50, 0, -40, 44, -59)
        line('#a86533', 4, -44, 0, 0, -44, 44, 0)
        crates(-46, 9, 3)
        return
      }
      c.scale(1 + (level - 1) * 0.075, 1 + (level - 1) * 0.075)
      if (id === 'hall') {
        fence(-81, -12, -55, -46, 3)
        tower(32, -29, 93, 50, roofs[1])
        house(-41, -17, 77, 39, 0, 1)
        house(37, -8, 81, 38, 0, 1)
        house(-14, 1, 104, 57, 0, 2)
        for (let x of [-47, -1]) {
          let y = x === -47 ? -33 : -22
          poly([x, y, x + 8, y + 2, x + 8, y + 25, x + 4, y + 22, x, y + 24], '#14639a', '#f6b937', 0.8)
          ellipse(x + 4, y + 9, 1.8, 2, '#ffd94a')
        }
        crates(53, 10, 2)
        fence(45, 22, 94, -2, 3)
      } else if (id === 'mill') {
        wheat(-96, -12)
        tower(12, 0, 94, 58, roofs[0])
        house(39, -1, 50, 24, 2, 1)
        crates(-25, 11, 2)
      } else if (id === 'farm') {
        wheat(-25, -22)
        house(-23, -3, 80, 31, 2)
        wheat(-7, 10)
        fence(-77, 0, -40, 11, 3)
      } else if (id === 'beacon') {
        tower(0, 0, 139, 65, roofs[3], true)
        fence(-58, -3, -5, 18, 4)
      } else if (id === 'observatory') {
        tower(-25, -18, 99, 54, roofs[1])
        house(19, 1, 100, 47, 1, 2)
      } else if (id === 'stone' || id === 'mine') {
        for (let j = 0; j < 15; j++) rock(range(-63, 57), range(-36, 8), range(15, 35))
        house(-21, -1, 69, 29, 1, 1)
        crates(21, 7, 3)
      } else {
        const t = id === 'house' ? 0 : id === 'forge' ? 3 : id === 'wood' ? 2 : id === 'saw' ? 0 : 1
        fence(-80, -11, -56, -39, 3)
        house(-9, 0, id === 'house' ? 92 : 97, id === 'inn' || id === 'market' ? 52 : 35, t)
        if (id === 'market' || id === 'inn') stall(22, 16)
        else if (id === 'wood' || id === 'saw') {
          for (let j = 0; j < 6; j++) {
            let x = 22 + (j % 3) * 10,
              y = 9 - Math.floor(j / 3) * 8
            line('#664024', 11, x, y, x + 28, y - 16)
            ellipse(x, y, 5, 5, '#ffc066', timber, 1.4)
          }
        } else {
          crates(20, 9, 2)
          fence(42, 14, 78, -6, 3)
        }
      }
      if (level > 1) for (let j = 1; j < level; j++) stall(-85 + (j - 1) * 45, 17)
    },
    49,
  )
}
export const rotor = () =>
  sprite(
    'rotor',
    152,
    152,
    1.7,
    () => {
      for (let j = 0; j < 4; j++) {
        c.rotate(Math.PI / 2)
        poly([5, -16, 19, -64, 1, -64, 1, -16], cream, timber, 1.6)
        for (let i = 0; i < 6; i++) line('#b28550', 1, 1, -18 - 8 * i, 5 + i * 2.65, -18 - 8 * i)
        line(timber, 4, 0, 0, 0, -67)
      }
      ellipse(0, 0, 7, 7, '#a4622f', dark, 2)
      ellipse(0, 0, 3, 3, '#ffcb72')
    },
    76,
  )
export function walker(ctx, x, y, color, hair, t, dir, load) {
  c = ctx
  c.save()
  c.translate(x, y)
  shadow(1, 1, 12, 4, 0.85)
  c.scale(dir, 1)
  const p = Math.sin(t * 7)
  for (let j of [-1, 1]) line('#442b20', 3, j * 2, -6, j * 3 * p, 0, j * 3 * p + 1.6, 0)
  c.translate(0, -Math.abs(p) * 1.5)
  poly([-4, -14, 3, -14, 5, -5, -5, -5], color, '#472d22', 1)
  line('#ffe3a3', 1, -4, -8, 4, -8)
  if (load) box(-8, -15, 6, 8, '#a15927')
  line('#edac6a', 2.8, -1, -12, -p * 4, -8)
  ellipse(0, -17, 5.1, 5.7, '#ffd293', '#60391e', 0.9)
  ellipse(3, -17, 1, 1.1, '#321a1b')
  ellipse(-1, -21, 5.5, 3.3, hair)
  ellipse(-4, -18, 2, 3.6, hair)
  if (load) {
    ellipse(0, -22, 7, 1.8, '#e6a037')
    ellipse(-1, -24, 4, 2.6, '#ffd76b')
  }
  c.restore()
}
