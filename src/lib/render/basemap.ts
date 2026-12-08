import { geoEquirectangular, geoPath } from 'd3-geo'
import { feature, mesh } from 'topojson-client'
import reliefUrl from '../../assets/relief.webp?url'
import type { World } from '../geo/countries'

const SEA = '#1f5aa6'
const LAND = '#f1dfb4'

/**
 * Natural Earth hypsometric tints with shaded relief, equirectangular 8192 x 4096
 * (see scripts/build-relief.sh). Resolves to undefined if it cannot be loaded or decoded,
 * in which case the basemap falls back to flat colours.
 */
export async function loadRelief(): Promise<ImageBitmap | undefined> {
  try {
    const response = await fetch(reliefUrl)
    if (!response.ok) return undefined
    return await createImageBitmap(await response.blob())
  } catch {
    return undefined
  }
}

/**
 * Basemap texture in equirectangular, 2:1: the relief with country borders drawn over it.
 * Borders live in the texture for now, so they soften at high zoom.
 */
export function drawBasemap(world: World, width: number, relief?: ImageBitmap): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = width / 2
  const ctx = canvas.getContext('2d')!
  const path = geoPath(geoEquirectangular().fitSize([canvas.width, canvas.height], { type: 'Sphere' }), ctx)
  const lineWidth = width / 4096

  if (relief) {
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(relief, 0, 0, canvas.width, canvas.height)
  } else {
    ctx.fillStyle = SEA
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.beginPath()
    path(feature(world, world.objects.land))
    ctx.fillStyle = LAND
    ctx.fill()
  }

  ctx.lineJoin = 'round'
  ctx.beginPath()
  path(mesh(world, world.objects.countries, (a, b) => a === b))
  ctx.lineWidth = lineWidth * 0.8
  ctx.strokeStyle = relief ? 'rgba(20, 50, 90, .45)' : 'rgba(60, 40, 10, .5)'
  ctx.stroke()

  ctx.beginPath()
  path(mesh(world, world.objects.countries, (a, b) => a !== b))
  ctx.lineWidth = lineWidth * 1.4
  ctx.strokeStyle = relief ? 'rgba(255, 255, 255, .85)' : 'rgba(120, 80, 30, .6)'
  ctx.stroke()

  return canvas
}
