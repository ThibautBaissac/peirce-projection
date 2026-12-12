import { geoEquirectangular, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import reliefUrl from '../../assets/relief.webp?url'
import type { World } from '../geo/countries'

/**
 * Natural Earth hypsometric tints with shaded relief, equirectangular 8192 x 4096
 * (see scripts/build-relief.sh), scaled down for GPUs with a smaller texture limit.
 * Resolves to undefined if it cannot be loaded or decoded.
 */
export async function loadRelief(maxWidth: number): Promise<ImageBitmap | undefined> {
  try {
    const response = await fetch(reliefUrl)
    if (!response.ok) return undefined
    const blob = await response.blob()
    const bitmap = await createImageBitmap(blob)
    if (bitmap.width <= maxWidth) return bitmap
    bitmap.close()
    return await createImageBitmap(blob, { resizeWidth: maxWidth, resizeHeight: maxWidth / 2, resizeQuality: 'high' })
  } catch {
    return undefined
  }
}

/** Fallback when the relief is unavailable: flat land on a flat sea, equirectangular 2:1. */
export function drawFlatBasemap(world: World, width: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = width / 2
  const ctx = canvas.getContext('2d')!
  const path = geoPath(geoEquirectangular().fitSize([canvas.width, canvas.height], { type: 'Sphere' }), ctx)
  ctx.fillStyle = '#1f5aa6'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.beginPath()
  path(feature(world, world.objects.land))
  ctx.fillStyle = '#f1dfb4'
  ctx.fill()
  return canvas
}
