<script lang="ts">
  import { buildCountries, findCountry, type Country } from './geo/countries'
  import { buildLines, type LineSet } from './geo/lines'
  import { OCEANS } from './geo/oceans'
  import { loadWorld } from './geo/world'
  import { K, planeToSphere } from './peirce/elliptic'
  import { apply, multiply, orthonormalize, rotationFromTo, vectorToLonLat } from './peirce/mat3'
  import { drawFlatBasemap, loadRelief } from './render/basemap'
  import { drawLabels, placeLabels } from './render/labels'
  import { drawLines, projectLines } from './render/lines'
  import { createRenderer, type Renderer } from './render/renderer'
  import { MAX_ZOOM, MIN_ZOOM, map } from './state.svelte'

  let canvas: HTMLCanvasElement
  let overlay: HTMLCanvasElement
  let renderer: Renderer | undefined
  let width = $state(0)
  let height = $state(0)
  let ready = $state(false)
  let error = $state('')
  let cursor = $state.raw<[number, number] | null>(null)
  let countries = $state.raw<Country[]>([])
  let dragging = $state(false)
  let coarseLines = $state.raw<LineSet>()
  let fineLines = $state.raw<LineSet>()
  /** The orientation once it has stopped changing: detailed lines are only projected for it. */
  let settledRotation = $state.raw(map.rotation)

  /** Zoom from which the 1:50m lines replace the 1:110m ones. */
  const FINE_ZOOM = 1.5

  /** Plane units per CSS pixel when one square fits the viewport. */
  const fit = $derived((2 * K) / (Math.min(width, height) * 0.92 || 1))
  const scale = $derived(fit / map.zoom)

  const toPlane = (sx: number, sy: number): [number, number] => [
    map.center[0] + (sx - width / 2) * scale,
    map.center[1] - (sy - height / 2) * scale,
  ]
  const toMapFrame = (sx: number, sy: number) => planeToSphere(...toPlane(sx, sy))
  const toLonLat = (sx: number, sy: number) => vectorToLonLat(apply(map.rotation, toMapFrame(sx, sy)))

  // Both are lazy: only the one the current frame asks for gets projected.
  const coarseProjected = $derived(coarseLines && projectLines(coarseLines, map.rotation))
  const fineProjected = $derived(fineLines && projectLines(fineLines, settledRotation))

  $effect(() => {
    const rotation = map.rotation
    const timer = setTimeout(() => (settledRotation = rotation), 150)
    return () => clearTimeout(timer)
  })

  const labels = $derived(map.labels ? placeLabels(OCEANS, countries, map.rotation) : [])

  const degrees = (v: number, positive: string, negative: string) =>
    `${Math.abs(v).toFixed(2).replace('.', ',')}° ${v >= 0 ? positive : negative}`
  const cursorLonLat = $derived(cursor && toLonLat(...cursor))
  const hovered = $derived(cursorLonLat && !dragging ? findCountry(countries, ...cursorLonLat) : undefined)
  const hud = $derived.by(() => {
    if (!ready) return 'Chargement…'
    const [lon, lat] = cursorLonLat ?? toLonLat(width / 2, height / 2)
    const zoom = map.zoom.toFixed(1).replace('.', ',')
    return `${cursor ? 'Curseur' : 'Centre'} : ${degrees(lat, 'N', 'S')} · ${degrees(lon, 'E', 'O')} · zoom ×${zoom}`
  })

  $effect(() => {
    let disposed = false
    try {
      renderer = createRenderer(canvas)
    } catch (e) {
      error = (e as Error).message
      return
    }
    const r = renderer
    Promise.all([loadWorld('50m'), loadWorld('110m'), loadRelief(r.maxTextureSize)]).then(
      ([world, coarseWorld, relief]) => {
        if (disposed) return
        r.setBasemap(relief ?? drawFlatBasemap(world, r.maxTextureSize))
        relief?.close()
        countries = buildCountries(world)
        coarseLines = buildLines(coarseWorld)
        fineLines = buildLines(world)
        ready = true
      },
      (e: Error) => (error = e.message),
    )
    const observer = new ResizeObserver(() => {
      width = canvas.clientWidth
      height = canvas.clientHeight
    })
    observer.observe(canvas)
    return () => {
      disposed = true
      observer.disconnect()
      r.dispose()
      renderer = undefined
    }
  })

  // Redraw on demand: one frame per change of view, size or layers.
  $effect(() => {
    if (!ready || !width || !height) return
    const frame = { center: map.center, scale, rotation: map.rotation, layers: $state.snapshot(map.layers) }
    const placed = labels
    // While the Earth turns, the light 1:110m lines follow every frame; the 1:50m ones
    // take over once it rests and the zoom makes the difference visible.
    const detailed = map.zoom >= FINE_ZOOM && settledRotation === map.rotation
    const lines = map.borders ? (detailed ? fineProjected : coarseProjected) : undefined
    const size = { width, height }
    const id = requestAnimationFrame(() => {
      if (!renderer) return
      const dpr = renderer.resize()
      renderer.render(frame)
      if (overlay.width !== canvas.width || overlay.height !== canvas.height) {
        overlay.width = canvas.width
        overlay.height = canvas.height
      }
      const ctx = overlay.getContext('2d')!
      const view = { center: frame.center, scale: frame.scale, dpr, ...size }
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, overlay.width, overlay.height)
      if (lines) drawLines(ctx, lines, view)
      drawLabels(ctx, placed, view)
    })
    return () => cancelAnimationFrame(id)
  })

  function zoomAt(sx: number, sy: number, factor: number) {
    const [px, py] = toPlane(sx, sy)
    const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, map.zoom * factor))
    const next = fit / zoom
    map.zoom = zoom
    map.moveTo(px - (sx - width / 2) * next, py + (sy - height / 2) * next)
  }

  const pointers = new Map<number, [number, number]>()
  let pinchDistance = 0

  function onpointerdown(ev: PointerEvent) {
    canvas.setPointerCapture(ev.pointerId)
    pointers.set(ev.pointerId, [ev.offsetX, ev.offsetY])
    pinchDistance = 0
    dragging = true
  }

  function onpointermove(ev: PointerEvent) {
    const now: [number, number] = [ev.offsetX, ev.offsetY]
    cursor = now
    const previous = pointers.get(ev.pointerId)
    if (!previous) return
    pointers.set(ev.pointerId, now)

    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      const distance = Math.hypot(a[0] - b[0], a[1] - b[1])
      if (pinchDistance) zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, distance / pinchDistance)
      pinchDistance = distance
    } else if (map.mode === 'rotate' || ev.shiftKey) {
      // The grabbed place stays under the pointer: R' = R · Q, where Q sends the new
      // map-frame direction of the pointer back onto the previous one.
      const q = rotationFromTo(toMapFrame(...now), toMapFrame(...previous))
      map.rotation = orthonormalize(multiply(map.rotation, q))
    } else {
      map.moveTo(map.center[0] - (now[0] - previous[0]) * scale, map.center[1] + (now[1] - previous[1]) * scale)
    }
  }

  function onpointerup(ev: PointerEvent) {
    pointers.delete(ev.pointerId)
    pinchDistance = 0
    dragging = pointers.size > 0
  }

  function onwheel(ev: WheelEvent) {
    ev.preventDefault()
    zoomAt(ev.offsetX, ev.offsetY, Math.exp(-ev.deltaY * 0.0015))
  }

  function ondblclick(ev: MouseEvent) {
    map.recenterOn(...toLonLat(ev.offsetX, ev.offsetY))
  }
</script>

<canvas
  bind:this={canvas}
  class:rotate={map.mode === 'rotate'}
  aria-label="Planisphère carré interactif"
  {onpointerdown}
  {onpointermove}
  {onpointerup}
  onpointercancel={onpointerup}
  onpointerleave={() => (cursor = null)}
  {onwheel}
  {ondblclick}
></canvas>
<canvas bind:this={overlay} class="overlay" aria-hidden="true"></canvas>
{#if cursor && !dragging && ready}
  <div class="tip" style:left="{Math.min(cursor[0] + 14, width - 180)}px" style:top="{Math.max(6, cursor[1] - 40)}px">
    {hovered?.name ?? 'Océan'}
  </div>
{/if}
<output class="hud">{hud}</output>
{#if error}
  <p class="error" role="alert">{error}</p>
{/if}

<style>
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    cursor: grab;
    touch-action: none;
  }
  canvas.rotate {
    cursor: move;
  }
  canvas:active {
    cursor: grabbing;
  }
  .hud {
    position: fixed;
    left: 10px;
    bottom: 10px;
    padding: 5px 9px;
    border-radius: 7px;
    background: rgba(8, 20, 45, 0.82);
    font-variant-numeric: tabular-nums;
    pointer-events: none;
  }
  .overlay {
    position: fixed;
    inset: 0;
    cursor: auto;
    pointer-events: none;
  }
  .tip {
    position: fixed;
    padding: 5px 10px;
    border-radius: 8px;
    background: rgba(8, 20, 45, 0.88);
    font-weight: 600;
    white-space: nowrap;
    pointer-events: none;
  }
  .error {
    position: fixed;
    inset: 0;
    display: grid;
    place-items: center;
    margin: 0;
    padding: 30px;
    text-align: center;
    background: #0b1730;
  }
</style>
