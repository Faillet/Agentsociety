import { plots, river, width, cast, region, seasonId } from './sim.js'
import { landscape, building, rotor, walker, edges, random, bridgeY } from './art.js'
const clamp = (v, l, h) => Math.max(l, Math.min(v, h))
const TAU = Math.PI * 2
const links = plots.map(() => [])
for (const [a, b, p] of edges) {
  links[a].push([b, p])
  links[b].push([a, [...p].reverse()])
}
const paths = new Map()
function path(a, b) {
  const key = a + '>' + b
  if (paths.has(key)) return paths.get(key)
  let q = [[a, []]],
    visited = new Set([a])
  for (const [i, points] of q) {
    if (i === b) {
      const lengths = [0]
      for (let j = 1; j < points.length; j++)
        lengths.push(
          lengths[j - 1] + Math.hypot(points[j][0] - points[j - 1][0], points[j][1] - points[j - 1][1]),
        )
      const route = { points, lengths, len: lengths.at(-1) }
      paths.set(key, route)
      return route
    }
    for (const [next, p] of links[i])
      if (!visited.has(next)) {
        visited.add(next)
        q.push([next, points.concat(p)])
      }
  }
}
function travelPoint(a, b, t) {
  const { points: p, lengths: l, len } = path(a, b)
  let d = t * len,
    i = 1
  while (l[i] < d && i < l.length - 1) i++
  const f = (d - l[i - 1]) / (l[i] - l[i - 1] || 1)
  const [x, y] = p[i - 1],
    dx = p[i][0] - x,
    dy = p[i][1] - y
  return [x + dx * f, y + dy * f, dx < 0 ? -1 : 1]
}
export function createWorld(canvas, mini, s, onTap) {
  const ctx = canvas.getContext('2d', { alpha: false }),
    m = mini.getContext('2d')
  const land = landscape(353),
    rnd = random(49),
    people = [],
    gains = []
  const home = { x: 0, y: -16 },
    cam = { ...home, z: 1 }
  let w,
    h,
    scale,
    dpr,
    picked = -1,
    placing = false,
    targets = [],
    clock = 0,
    pan = null,
    dirty = true,
    lastMini = 0,
    selected = -1
  const ripples = Array.from({ length: 200 }, () => [rnd(), rnd() * 1700 - 850, rnd() * 6])
  const motes = Array.from({ length: 160 }, () => [rnd() * 2200 - 1100, rnd() * 1600 - 800, rnd() * 10])
  function resize() {
    w = innerWidth
    h = innerHeight
    dpr = Math.min(devicePixelRatio, 2, Math.sqrt(3300000 / w / h))
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    scale = Math.max(0.48, Math.min(1.7, Math.max(w / 1280, h / 890), w / 650, h / 530))
    dirty = true
  }
  resize()
  addEventListener('resize', resize)
  const zoom = () => scale * cam.z
  function bounds() {
    cam.z = clamp(cam.z, Math.max(0.53, w / scale / 2400, h / scale / 1750), 2.65)
    const X = Math.max(0, 1218 - w / zoom() / 2),
      Y = Math.max(0, 892 - h / zoom() / 2)
    cam.x = clamp(cam.x, -X, X)
    cam.y = clamp(cam.y, -Y, Y)
    dirty = true
  }
  function move(x = 0, y = -16, z = 1) {
    pan = { x, y, z }
    dirty = true
  }
  function magnify(ratio, x = w / 2, y = h / 2) {
    pan = null
    const old = zoom()
    cam.z *= ratio
    bounds()
    cam.x += (x - w / 2) * (1 / old - 1 / zoom())
    cam.y += (y - h / 2) * (1 / old - 1 / zoom())
    bounds()
  }
  let pts = new Map(),
    start = null
  const dist = () => {
    let [a, b] = [...pts.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    pan = null
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
    start = pts.size === 1 ? [e.clientX, e.clientY] : null
  }
  canvas.onpointermove = (e) => {
    let p = pts.get(e.pointerId)
    if (!p) return
    let x = e.clientX,
      y = e.clientY,
      dx = x - p.x,
      dy = y - p.y
    if (start && Math.hypot(x - start[0], y - start[1]) > 7) start = null
    if (pts.size === 2) {
      const old = dist()
      p.x = x
      p.y = y
      const [a, b] = [...pts.values()]
      if (old > 3) magnify(dist() / old, (a.x + b.x) / 2, (a.y + b.y) / 2)
    }
    if (!start) {
      cam.x -= dx / zoom() / pts.size
      cam.y -= dy / zoom() / pts.size
      bounds()
    }
    p.x = x
    p.y = y
  }
  canvas.onpointercancel = (e) => {
    pts.delete(e.pointerId)
    start = null
  }
  canvas.onpointerup = (e) => {
    pts.delete(e.pointerId)
    if (!start) return
    start = null
    const x = cam.x + (e.clientX - w / 2) / zoom(),
      y = cam.y + (e.clientY - h / 2) / zoom()
    const t = targets
      .slice()
      .reverse()
      .find((a) => Math.hypot(x - a.x, y - a.y) < a.radius / zoom())
    if (t) return onTap(t.type, t.i)
    const i = plots
      .map(([X, Y], i) => [i, Math.hypot((x - X) * 0.84, y - Y + (s.b[i] ? 36 : 0))])
      .sort((a, b) => a[1] - b[1])[0]
    if (i[1] < (s.b[i[0]] ? 78 : 60)) onTap('plot', i[0])
    else if (!placing) onTap('clear')
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    magnify(Math.exp(-e.deltaY * 0.0012), e.clientX, e.clientY)
  }
  mini.onclick = (e) => {
    const b = mini.getBoundingClientRect()
    move(((e.clientX - b.left) / b.width - 0.5) * 2230, ((e.clientY - b.top) / b.height - 0.5) * 1980, cam.z)
  }
  function map() {
    m.fillStyle = '#779d47'
    m.fillRect(0, 0, 240, 240)
    m.save()
    m.translate(120, 120)
    m.scale(240 / 2230, 240 / 1980)
    for (const t of land.trees) {
      m.fillStyle = t.id > 11 ? '#c3b38b' : '#285939'
      m.fillRect(t.x - 21, t.y - 20, 49, 53)
    }
    for (const [, , p] of edges) {
      m.strokeStyle = '#dcb977'
      m.lineWidth = 17
      m.beginPath()
      for (const a of p) m.lineTo(...a)
      m.stroke()
    }
    m.fillStyle = '#47bacc'
    for (let y = -980; y < 980; y += 8) m.fillRect(river(y), y, width(y), 10)
    for (let i in s.b) {
      const [x, y] = plots[i]
      m.fillStyle = '#6b331e'
      m.fillRect(x - 40, y - 35, 85, 81)
      m.fillStyle = '#ffcb70'
      m.fillRect(x - 30, y - 25, 65, 57)
    }
    m.strokeStyle = '#fff3c9'
    m.lineWidth = 16
    m.strokeRect(cam.x - w / zoom() / 2, cam.y - h / zoom() / 2, w / zoom(), h / zoom())
    m.restore()
  }
  function marker(x, y, i, txt, active) {
    let k = 1 / zoom(),
      a = active ? 21 : 17
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(k, k)
    ctx.shadowColor = '#18201385'
    ctx.shadowBlur = 5
    ctx.shadowOffsetY = 3
    ctx.beginPath()
    ctx.arc(0, 0, a, 0, TAU)
    ctx.fillStyle = active ? '#ffcd56' : '#163239de'
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.shadowOffsetY = 0
    ctx.lineWidth = 2
    ctx.strokeStyle = active ? '#fff5b4' : '#ffdd8e'
    ctx.stroke()
    ctx.fillStyle = active ? '#57310c' : '#fff2bd'
    ctx.font = txt === '!' ? 'bold 26px Georgia' : '24px Arial'
    ctx.textAlign = 'center'
    ctx.fillText(txt, 0, txt === '!' ? 8 : 8)
    ctx.restore()
    targets.push({ type: txt === '!' ? 'story' : 'plot', i, x, y, radius: 25 })
  }
  function draw(dt, elapsed) {
    clock += dt
    const t = clock
    if (pan) {
      for (const k in cam) cam[k] += (pan[k] - cam[k]) * 0.21
      if (Math.hypot(pan.x - cam.x, pan.y - cam.y) < 0.7 && Math.abs(pan.z - cam.z) < 0.002) {
        Object.assign(cam, pan)
        pan = null
      }
      dirty = true
    }
    if (dirty) {
      bounds()
      dirty = false
      map()
    }
    if (elapsed - lastMini > 1200) {
      lastMini = elapsed
      map()
    }
    const season = seasonId(s)
    const z = zoom(),
      visible = (x, y) => Math.abs(x - cam.x) < w / z / 2 + 160 && Math.abs(y - cam.y) < h / z / 2 + 235
    ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (w / 2 - cam.x * z), dpr * (h / 2 - cam.y * z))
    land.draw(ctx)
    targets = []
    if (season) {
      ctx.fillStyle = ['', '#ffe16218', '#ca611e33', '#daeaff88'][season]
      ctx.fillRect(-1220, -895, 2440, 1790)
    }
    for (const [a, b, k] of ripples) {
      const y = ((b + 850 + t * 9) % 1700) - 850,
        x = river(y) + width(y) * a
      if (Math.abs(y - bridgeY) < 35 || !visible(x, y)) continue
      ctx.fillStyle = 'rgba(232,255,255,' + (0.35 + 0.32 * Math.sin(k + t * 1.7)) + ')'
      ctx.beginPath()
      ctx.ellipse(x, y, 2 + k, 1, -0.12, 0, TAU)
      ctx.fill()
      if (k < 0.42) {
        ctx.fillRect(x - 1, y - 5, 2, 10)
        ctx.fillRect(x - 5, y - 1, 10, 2)
      }
    }
    const queue = land.trees.filter((e) => visible(e.x, e.y)),
      built = Object.keys(s.b).map(Number)
    for (const i of built) {
      const [x, y] = plots[i],
        b = s.b[i]
      if (!visible(x, y)) continue
      if (selected === i) {
        ctx.fillStyle = '#ffdc5652'
        ctx.strokeStyle = '#fff395'
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.ellipse(x, y, 100, 41, 0, 0, TAU)
        ctx.fill()
        ctx.stroke()
      }
      queue.push({ x, y, paint: building(b.id, b.level), b, i })
    }
    for (let i = 0; i < Math.min(s.pop, 52); i++) {
      const j = 1 + (i % (built.length - 1)),
        a = built[j],
        b = i % 3 === 0 ? built[(j % (built.length - 1)) + 1] : 0
      let f = ((t * (22 + ((i * 7) % 11))) / path(a, b).len + i * 0.618) % 2
      let [x, y, d] = travelPoint(a, b, f > 1 ? 2 - f : f)
      if (Math.abs(y - bridgeY) < 5 && x > river(y) && x < river(y) + width(y)) y -= 8
      y += (i % 5) * 2 - 4
      if (visible(x, y)) queue.push({ x, y, person: i, d: f > 1 ? -d : d })
    }
    queue.sort((a, b) => a.y - b.y)
    for (const e of queue) {
      const { x, y, b, person: i } = e
      if (i !== undefined) {
        const who = cast[i % cast.length]
        walker(
          ctx,
          x,
          y,
          ['#b32c20', '#12699c', '#f39825', '#478458', '#854393'][i % 5],
          who.hair,
          t + i,
          e.d,
          i % 3 === 0,
        )
        if (!placing) targets.push({ type: 'person', i, x, y: y - 14, radius: Math.min(16, z * 14) })
        continue
      }
      e.paint(ctx, x, y, e.size)
      if (!b || !b.level) continue
      const k = 1 + 0.075 * (b.level - 1)
      if (b.id === 'beacon') {
        ctx.save()
        ctx.translate(x, y - 121)
        ctx.rotate(t * 0.45)
        const light = ctx.createLinearGradient(0, 0, 330, 0)
        light.addColorStop(0, '#fff78ccd')
        light.addColorStop(1, '#fff39a00')
        ctx.fillStyle = light
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(330, -61)
        ctx.lineTo(330, 61)
        ctx.fill()
        ctx.restore()
      }
      if (b.id === 'mill') {
        ctx.save()
        ctx.translate(x + 9 * k, y - 77 * k)
        ctx.rotate(b.off ? 0.65 : t * 0.65 + 0.26)
        ctx.scale(1, 0.92)
        rotor()(ctx, 0, 0, k)
        ctx.restore()
      }
      if (b.id === 'hall' || b.id === 'beacon') {
        const a = b.id === 'hall' ? x + 32 : x,
          B = y - (b.id === 'hall' ? 167 : 222)
        ctx.strokeStyle = '#573820'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(a, B + 30)
        ctx.lineTo(a, B - 8)
        ctx.stroke()
        for (let j = 0; j < 37; j++) {
          const Y = B - 6 + Math.sin(j * 0.16 - t * 3) * j * 0.09
          ctx.fillStyle = j % 33 < 3 ? '#ffc844' : '#087baf'
          ctx.fillRect(a + j, Y, 1.3, 18 - Math.max(0, 9 - Math.abs(j - 28)))
          ctx.fillStyle = '#ffdb68'
          ctx.fillRect(a + j, Y, 1.2, 1.6)
        }
      }
      if (['house', 'forge', 'farm', 'inn', 'saw'].includes(b.id) && !b.off) {
        const X = x - (b.id === 'farm' ? 42 : 32) * k,
          Y = y - (b.id === 'inn' ? 105 : b.id === 'farm' ? 78 : 90) * k
        for (let j = 0; j < 8; j++) {
          const f = (j / 8 + t * 0.27 + e.i * 0.31) % 1
          ctx.fillStyle = 'rgba(255,244,218,' + 0.49 * (1 - f) + ')'
          ctx.beginPath()
          ctx.arc(X + f * 22 + Math.sin(t * 2 + f * 6) * 4, Y - f * 52, 3 + f * 9, 0, TAU)
          ctx.fill()
        }
      }
    }
    if (season === 3) {
      ctx.fillStyle = '#fffeffcb'
      for (let j = 0; j < 125; j++) {
        const x = cam.x + (Math.sin(j * 483) * 0.5 * w + Math.sin(j + t) * 14) / z
        const y = cam.y + (((j * 91 + t * 32) % h) - h * 0.5) / z
        ctx.beginPath()
        ctx.arc(x, y, (1 + (j % 3) * 0.45) / z, 0, TAU)
        ctx.fill()
      }
    } else
      for (const [x, y, j] of motes)
        if (visible(x, y)) {
          ctx.fillStyle = 'rgba(255,252,159,' + (0.38 + 0.38 * Math.cos(t + j)) + ')'
          ctx.beginPath()
          ctx.arc(x + Math.sin(t * 0.64 + j) * 28, y + Math.cos(t + j) * 8, 1.9, 0, TAU)
          ctx.fill()
        }
    for (let i = 0; i < 5; i++) {
      const x = ((t * 41 + 1270) % 2400) - 1200 - i * 35,
        y = -290 + Math.sin(t * 0.3) * 70 + i * 21
      const a = Math.sin(t * 4 + i) * 4
      ctx.strokeStyle = '#304633'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x - 9, y - a)
      ctx.lineTo(x, y + 3)
      ctx.lineTo(x + 10, y - a)
      ctx.stroke()
    }
    // Light follows simulation time, with a bright, readable moonlit interval.
    const sun = Math.sin(((s.t % 120) / 120) * TAU + 0.54)
    if (sun < 0.25) {
      ctx.fillStyle = 'rgba(24,36,99,' + (0.25 - sun) * 0.39 + ')'
      ctx.fillRect(-1220, -895, 2440, 1790)
      for (const i of built) {
        const [x, y] = plots[i],
          g = ctx.createRadialGradient(x, y - 18, 0, x, y - 18, 68)
        g.addColorStop(0, 'rgba(255,186,60,' + (0.25 - sun) * 0.44 + ')')
        g.addColorStop(1, '#ffb40000')
        ctx.fillStyle = g
        ctx.fillRect(x - 68, y - 86, 136, 136)
      }
    }
    for (let i = 0; i < plots.length; i++) {
      const [x, y] = plots[i],
        b = s.b[i]
      if (!visible(x, y)) continue
      if (b?.left) {
        ctx.fillStyle = '#282021'
        ctx.fillRect(x - 43, y - 82, 86, 10)
        ctx.fillStyle = '#ffc94c'
        ctx.fillRect(x - 41, y - 80, 82 * (1 - b.left / b.total), 6)
      }
      if (
        !b &&
        region(i) <= s.trip &&
        (placing || i === 5 || i === 6) &&
        Math.abs(x - cam.x) * z < w / 2 - 18
      ) {
        if (placing) {
          ctx.fillStyle = i === picked ? '#ffce546e' : '#faffd74a'
          ctx.strokeStyle = '#fff4af'
          ctx.lineWidth = 2
          ctx.setLineDash([6, 4])
          ctx.beginPath()
          ctx.ellipse(x, y, 72, 34, 0, 0, TAU)
          ctx.fill()
          ctx.stroke()
          ctx.setLineDash([])
        }
        marker(x, y, i, i === picked ? '✓' : '+', i === picked)
      }
    }
    if (!placing && s.ch === 12) {
      s.projects.forEach((v, i) => {
        if (v !== 3) return
        const a = -78 + i * 47
        ctx.fillStyle = '#773d22'
        ctx.fillRect(a, 16, 2, 38)
        ctx.fillStyle = ['#169d73', '#c74d2d', '#158dba', '#9940ae'][i]
        ctx.fillRect(a + 2, 16, 19, 14)
        ctx.fillStyle = '#ffe272'
        ctx.fillRect(a + 8, 20, 6, 6)
      })
    }
    if (!placing && s.ch < 12) marker(-35, -129 + Math.sin(t * 2) * 4, 0, '!', true)
    for (let i = gains.length - 1; i >= 0; i--) {
      let g = gains[i]
      g.life -= dt
      if (g.life <= 0) {
        gains.splice(i, 1)
        continue
      }
      ctx.save()
      ctx.translate(g.x, g.y - 110 - (1.4 - g.life) * 24)
      ctx.scale(1 / z, 1 / z)
      ctx.font = 'bold 15px system-ui'
      ctx.lineWidth = 4
      ctx.strokeStyle = '#192e28'
      ctx.fillStyle = '#ffe594'
      ctx.textAlign = 'center'
      ctx.globalAlpha = Math.min(1, g.life * 2)
      ctx.strokeText(g.text, 0, 0)
      ctx.fillText(g.text, 0, 0)
      ctx.restore()
    }
  }
  return {
    draw,
    move,
    zoom: magnify,
    place: (v, i) => {
      placing = v
      picked = i
    },
    select: (i) => {
      selected = i
    },
    gain: (i, text) => {
      let [x, y] = plots[i]
      gains.push({ x, y, text, life: 1.4 })
    },
  }
}
