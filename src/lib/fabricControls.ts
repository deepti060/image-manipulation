import { Control, controlsUtils } from 'fabric'

function drawCircleBadge(
  ctx: CanvasRenderingContext2D,
  left: number,
  top: number,
  drawIcon: (c: CanvasRenderingContext2D) => void,
) {
  const radius = 12
  ctx.save()
  ctx.translate(left, top)

  ctx.shadowColor = 'rgba(15, 23, 42, 0.18)'
  ctx.shadowBlur = 4
  ctx.shadowOffsetX = 0
  ctx.shadowOffsetY = 1.5

  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, Math.PI * 2)
  ctx.fillStyle = '#ffffff'
  ctx.fill()

  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0
  ctx.shadowOffsetX = 0
  ctx.shadowOffsetY = 0
  ctx.lineWidth = 1
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)'
  ctx.stroke()

  ctx.strokeStyle = '#334155'
  ctx.fillStyle = '#334155'
  ctx.lineWidth = 1.5
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  drawIcon(ctx)

  ctx.restore()
}

function renderRotateControl(
  ctx: CanvasRenderingContext2D,
  left: number,
  top: number,
) {
  drawCircleBadge(ctx, left, top, (c) => {
    // Two curved rotation arrows matching Fotor's handle
    c.beginPath()
    c.arc(0, 0, 5.2, -Math.PI * 0.85, -Math.PI * 0.1)
    c.stroke()
    c.beginPath()
    c.moveTo(2.4, -4.1)
    c.lineTo(5.1, -1.5)
    c.lineTo(5.8, -4.5)
    c.stroke()

    c.beginPath()
    c.arc(0, 0, 5.2, Math.PI * 0.15, Math.PI * 0.9)
    c.stroke()
    c.beginPath()
    c.moveTo(-2.4, 4.1)
    c.lineTo(-5.1, 1.5)
    c.lineTo(-5.8, 4.5)
    c.stroke()
  })
}

function renderMoveControl(
  ctx: CanvasRenderingContext2D,
  left: number,
  top: number,
) {
  drawCircleBadge(ctx, left, top, (c) => {
    // Four-way cross arrows matching Fotor's move handle
    c.beginPath()
    c.moveTo(-5.5, 0)
    c.lineTo(5.5, 0)
    c.moveTo(0, -5.5)
    c.lineTo(0, 5.5)
    // Top arrow
    c.moveTo(-1.8, -3.7)
    c.lineTo(0, -5.6)
    c.lineTo(1.8, -3.7)
    // Bottom arrow
    c.moveTo(-1.8, 3.7)
    c.lineTo(0, 5.6)
    c.lineTo(1.8, 3.7)
    // Left arrow
    c.moveTo(-3.7, -1.8)
    c.lineTo(-5.6, 0)
    c.lineTo(-3.7, 1.8)
    // Right arrow
    c.moveTo(3.7, -1.8)
    c.lineTo(5.6, 0)
    c.lineTo(3.7, 1.8)
    c.stroke()
  })
}

function createBottomActionControls() {
  return {
    mtr: new Control({
      x: 0,
      y: 0.5,
      offsetX: -17,
      offsetY: 26,
      withConnection: false,
      sizeX: 24,
      sizeY: 24,
      touchSizeX: 36,
      touchSizeY: 36,
      actionHandler: controlsUtils.rotationWithSnapping,
      cursorStyleHandler: controlsUtils.rotationStyleHandler,
      actionName: 'rotate',
      render: renderRotateControl,
    }),
    move: new Control({
      x: 0,
      y: 0.5,
      offsetX: 17,
      offsetY: 26,
      withConnection: false,
      sizeX: 24,
      sizeY: 24,
      touchSizeX: 36,
      touchSizeY: 36,
      actionHandler: controlsUtils.dragHandler,
      cursorStyleHandler: () => 'move',
      actionName: 'drag',
      render: renderMoveControl,
    }),
  }
}

export function createFotorTextboxControls() {
  return {
    ...controlsUtils.createTextboxDefaultControls(),
    ...createBottomActionControls(),
  }
}

export function createFotorObjectControls() {
  return {
    ...controlsUtils.createObjectDefaultControls(),
    ...createBottomActionControls(),
  }
}

export function createFotorGroupControls() {
  const defaults = controlsUtils.createObjectDefaultControls()
  return {
    tl: defaults.tl,
    tr: defaults.tr,
    bl: defaults.bl,
    br: defaults.br,
    ...createBottomActionControls(),
  }
}
