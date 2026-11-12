const packetEntry = -5.9
const packetExit = 5.9
const railHeight = 1.05
const modulePositions = [-4.25, -1.55, 1.05, 4.55]
export const alarmStart = 0.83

const routePoints = [
  [0, packetEntry], [0.13, -4.25], [0.2, -4.25], [0.32, -1.55],
  [0.41, -1.55], [0.55, 1.05], [0.66, 1.05], [0.83, 4.55],
  [0.92, 4.55], [1, packetExit]
]

export function auditStageAt(progress) {
  if (progress < 0.23) return 0
  if (progress < 0.45) return 1
  if (progress < 0.72) return 2
  return 3
}

function packetPosition(progress) {
  const index = routePoints.findIndex(([time]) => time >= progress)
  if (index <= 0) return packetEntry
  const [start, from] = routePoints[index - 1]
  const [end, to] = routePoints[index]
  return from + (to - from) * (progress - start) / (end - start)
}

const palettes = {
  light: {
    grid: '#6093a429', outline: '#50869e90', etch: '#4f849c70', rail: '#4f94aa',
    deck: ['#b8d4e2', '#a5c5d6', '#deedf3'],
    frame: ['#82aebe', '#b6d8e5', '#ecfbff'],
    panel: '#83c9df24', circuit: '#2d829c74', beam: '#0083a3',
    packet: ['#08738e', '#50b6cd', '#effeff'], glow: '#26adca90', shadow: '#234e6e38',
    branch: '#536ca1', alert: '#a8482c', alarm: ['#a8482c', '#d77648', '#ffe3b8']
  },
  dark: {
    grid: '#5799bf26', outline: '#4d9bbe85', etch: '#4e9abf65', rail: '#3283a7',
    deck: ['#0d2537', '#0a1d2e', '#183951'],
    frame: ['#1c536a', '#307893', '#63a7c0'],
    panel: '#5fc3ea20', circuit: '#64b6d97c', beam: '#68e6f7',
    packet: ['#1a96b3', '#63e1f4', '#efffff'], glow: '#54d9fcbb', shadow: '#020914ac',
    branch: '#91a7ef', alert: '#ffad75', alarm: ['#ad572c', '#ffad75', '#fff0c6']
  }
}

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

function unit(vector) {
  const length = Math.hypot(...vector)
  return vector.map(value => value / length)
}

function projectScene(width, height, tilt) {
  const camera = [-4.9 + tilt.x * 0.65, 6.7 + tilt.y * 0.6, 12.8]
  const forward = unit([-camera[0], 0.78 - camera[1], -camera[2]])
  const right = unit([-forward[2], 0, forward[0]])
  const up = [
    right[1] * forward[2] - right[2] * forward[1],
    right[2] * forward[0] - right[0] * forward[2],
    right[0] * forward[1] - right[1] * forward[0]
  ]
  const focal = Math.min(width * 1.04, height * 2.08)

  return point => {
    const relative = point.map((value, index) => value - camera[index])
    const scale = focal / dot(relative, forward)
    return [width * 0.51 + dot(relative, right) * scale, height * 0.44 - dot(relative, up) * scale]
  }
}

export function drawPacketScene(context, { width, height, dark, tilt, active, progress, waiting, hitRule }) {
  const color = dark ? palettes.dark : palettes.light
  const project = projectScene(width, height, tilt)
  context.clearRect(0, 0, width, height)

  function path(points) {
    context.beginPath()
    points.forEach((point, index) => {
      const [x, y] = project(point)
      if (index === 0) context.moveTo(x, y)
      else context.lineTo(x, y)
    })
  }

  function line(points, stroke, width = 1) {
    path(points)
    context.strokeStyle = stroke
    context.lineWidth = width
    context.stroke()
  }

  function face(points, fill, stroke = color.outline) {
    path(points)
    context.closePath()
    context.fillStyle = fill
    context.fill()
    if (stroke) {
      context.strokeStyle = stroke
      context.lineWidth = 0.7
      context.stroke()
    }
  }

  function box(x, y, z, dx, dy, dz, fills, edge) {
    const x2 = x + dx, y2 = y + dy, z2 = z + dz
    face([[x, y, z], [x, y, z2], [x, y2, z2], [x, y2, z]], fills[0], edge)
    face([[x, y, z2], [x2, y, z2], [x2, y2, z2], [x, y2, z2]], fills[1], edge)
    face([[x, y2, z], [x2, y2, z], [x2, y2, z2], [x, y2, z2]], fills[2], edge)
  }

  function dotAt(point, radius, fill) {
    const [x, y] = project(point)
    context.beginPath()
    context.arc(x, y, radius, 0, Math.PI * 2)
    context.fillStyle = fill
    context.fill()
  }

  function dashed(points, stroke) {
    context.save()
    context.setLineDash([4, 5])
    line(points, stroke, 1.25)
    context.restore()
  }

  function eventBlock(x, y, z, alarm = false) {
    context.save()
    context.shadowBlur = 13
    context.shadowColor = alarm ? color.alert : color.glow
    box(x - 0.16, y - 0.15, z - 0.16, 0.32, 0.3, 0.32,
      alarm ? color.alarm : color.packet, alarm ? color.alert : color.beam)
    context.restore()
  }

  context.save()
  context.lineJoin = 'round'
  context.lineCap = 'round'

  // The grid extends beyond the assembly and fades into the stage.
  context.save()
  for (let x = -7; x <= 7; x++) {
    context.globalAlpha = 1 - Math.abs(x) * 0.075
    line([[x, -0.59, -3.5], [x, -0.59, 4.5]], color.grid)
  }
  for (let z = -3.5; z <= 4.5; z++) {
    context.globalAlpha = 1 - Math.abs(z) * 0.12
    line([[-7, -0.59, z], [7, -0.59, z]], color.grid)
  }
  context.restore()

  context.save()
  context.shadowColor = color.shadow
  context.shadowBlur = 21
  context.shadowOffsetY = 12
  face([[-6.25, -0.47, -2.16], [6.25, -0.47, -2.16], [6.25, -0.47, 2.16], [-6.25, -0.47, 2.16]], color.shadow, null)
  context.restore()

  box(-6.25, -0.42, -2.2, 12.5, 0.36, 4.4, color.deck)
  box(-6.05, -0.06, -2.04, 12.1, 0.11, 4.08, color.deck)
  for (const z of [-1.95, 1.95]) {
    line([[-5.95, 0.06, z], [5.95, 0.06, z]], color.etch)
    for (let x = -5.75; x <= 5.75; x += 0.25) {
      const length = Number.isInteger(x) ? 0.15 : 0.07
      line([[x, 0.06, z], [x, 0.06, z - Math.sign(z) * length]], color.etch)
    }
  }

  const branchY = 0.28
  const http2 = [[-1.65, branchY, 0], [-0.92, branchY, -1.18], [2.05, branchY, -1.18]]
  const websocket = [[-1.65, branchY, 0], [-0.55, branchY, -1.86], [3.45, branchY, -1.86]]
  const asyncStart = [1.05, 0.33, 0.24]
  const asyncBend = [1.7, 0.33, 1.46]
  const asyncEnd = [3.15, 0.33, 1.46]
  const alarmEnd = [5.67, 0.33, 1.46]
  const checking = progress !== null && progress >= 0.54 && progress < alarmStart
  const alarming = hitRule && progress !== null && progress >= alarmStart
  dashed(http2, color.branch)
  dashed(websocket, color.branch)
  dashed([asyncStart, asyncBend, asyncEnd], checking ? color.beam : color.branch)
  dashed([asyncEnd, alarmEnd], alarming ? color.alert : color.etch)
  for (const lane of [http2, websocket]) dotAt(lane[2], 2.6, color.branch)
  box(2.82, 0.06, 1.18, 0.68, 0.25, 0.56, color.deck, checking ? color.beam : color.branch)
  box(5.35, 0.06, 1.17, 0.66, 0.26, 0.58, alarming ? color.alarm : color.deck, alarming ? color.alert : color.outline)

  for (const z of [-0.35, 0.35]) {
    line([[packetEntry, railHeight, z], [packetExit, railHeight, z]], color.rail, 1.25)
    line([[packetEntry, railHeight - 0.1, z], [packetExit, railHeight - 0.1, z]], color.etch)
  }
  line([[packetEntry, railHeight, 0], [packetExit, railHeight, 0]], color.circuit)

  for (const [index, x] of modulePositions.entries()) {
    const edge = active === index ? color.beam : color.outline
    box(x - 0.91, 0.05, -0.91, 1.82, 0.18, 1.82, color.deck, edge)
    if (index === 0) {
      // The queue is drawn as a stack of event slots, with one event on the rail.
      for (const y of [0.26, 0.56, 0.86, 1.25, 1.55]) {
        box(x - 0.72, y, -0.68, 1.44, 0.18, 1.36, color.frame, edge)
        line([[x - 0.55, y + 0.09, 0.69], [x + 0.48, y + 0.09, 0.69]], color.circuit)
      }
    } else if (index === 1) {
      // The parser exposes request and response panes on either side of the rail.
      for (const z of [-0.78, 0.78]) {
        face([[x - 0.62, 0.42, z], [x + 0.62, 0.42, z], [x + 0.62, 1.93, z], [x - 0.62, 1.93, z]], color.panel, edge)
        for (const y of [0.7, 1.01, 1.32, 1.62]) {
          line([[x - 0.44, y, z], [x + 0.35, y, z]], edge)
        }
      }
      box(x - 0.65, 1.96, -0.85, 1.3, 0.12, 1.7, color.frame, edge)
    } else if (index === 2) {
      // Individual processing blocks represent the configured Node / Action chain.
      for (const [offset, height] of [[0.52, 1.15], [0, 1.5], [-0.52, 1.8]]) {
        box(x + offset - 0.17, 0.25, -0.65, 0.34, height, 1.3, color.frame, edge)
        dotAt([x + offset, height + 0.13, 0.68], 1.9, active === index ? color.beam : color.rail)
      }
    } else {
      // Two log slots share the Kafka output, while the alert rail stays conditional.
      for (const z of [-0.76, 0.16]) {
        box(x - 0.52, 0.25, z, 1.04, 1.63, 0.57, color.frame, edge)
        for (const y of [0.66, 0.93, 1.2, 1.47]) {
          line([[x - 0.35, y, z + 0.58], [x + 0.36, y, z + 0.58]], color.circuit)
        }
      }
    }
  }

  const x = progress === null ? packetEntry : packetPosition(progress)
  if (progress !== null) {
    const trail = Math.max(packetEntry - 0.3, x - 1.65)
    const [tailX, tailY] = project([trail, railHeight, 0])
    const [headX, headY] = project([x, railHeight, 0])
    if (Math.abs(headX - tailX) > 0.5) {
      const gradient = context.createLinearGradient(tailX, tailY, headX, headY)
      gradient.addColorStop(0, '#55cfee00')
      gradient.addColorStop(1, color.beam)
      line([[trail, railHeight, 0], [x, railHeight, 0]], gradient, 2.3)
    }
  }
  if (!waiting) {
    if (progress !== null && progress < 0.2) {
      for (const [delay, lane] of [[0.035, -0.34], [0.067, 0.34], [0.099, -0.34]]) {
        if (progress > delay) eventBlock(packetPosition(progress - delay), railHeight, lane)
      }
    }
    eventBlock(x, railHeight, 0)
  }
  if (checking) {
    const step = (progress - 0.54) / (alarmStart - 0.54) * 2
    const [from, to, fraction] = step < 1 ? [asyncStart, asyncBend, step] : [asyncBend, asyncEnd, step - 1]
    eventBlock(...from.map((value, index) => value + (to[index] - value) * fraction))
  }
  if (alarming) {
    const alertX = asyncEnd[0] + (alarmEnd[0] - asyncEnd[0]) * (progress - alarmStart) / (1 - alarmStart)
    eventBlock(alertX, alarmEnd[1], alarmEnd[2], true)
  }
  context.restore()

  return {
    entry: project([packetEntry, railHeight, 0]),
    modules: modulePositions.map((position, index) => project([position, [1.94, 2.27, 2.27, 2.17][index], 0.45])),
    branches: [
      project([-0.06, 0.9, 0.81]),
      project([0.72, 0.92, -1.22]),
      project([3.75, 0.16, -1.86]),
      project([2.62, 0.49, 1.67]),
      project([5.49, 0.46, 1.68])
    ]
  }
}
