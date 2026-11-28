import { geoEquirectangular, geoPath } from 'd3-geo'
import { feature, mesh } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import worldUrl from 'world-atlas/countries-50m.json?url'

type World = Topology<{ countries: GeometryCollection; land: GeometryCollection }>

const SEA = '#1f5aa6'
const LAND = '#f1dfb4'

/**
 * Placeholder basemap: flat land and borders drawn in equirectangular, 2:1.
 * To be replaced by a relief raster; vectors will then move to an overlay.
 */
export async function drawBasemap(width: number): Promise<HTMLCanvasElement> {
  const response = await fetch(worldUrl)
  if (!response.ok) throw new Error(`Fond de carte : HTTP ${response.status}`)
  const world = (await response.json()) as World

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = width / 2
  const ctx = canvas.getContext('2d')!
  const path = geoPath(geoEquirectangular().fitSize([canvas.width, canvas.height], { type: 'Sphere' }), ctx)
  const lineWidth = width / 4096

  ctx.fillStyle = SEA
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  ctx.beginPath()
  path(feature(world, world.objects.land))
  ctx.fillStyle = LAND
  ctx.fill()

  ctx.lineWidth = lineWidth
  ctx.beginPath()
  path(mesh(world, world.objects.countries, (a, b) => a !== b))
  ctx.strokeStyle = 'rgba(120, 80, 30, .6)'
  ctx.stroke()

  ctx.beginPath()
  path(mesh(world, world.objects.countries, (a, b) => a === b))
  ctx.strokeStyle = 'rgba(60, 40, 10, .5)'
  ctx.stroke()

  return canvas
}
