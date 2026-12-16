#!/usr/bin/env node
// Renders public/og-image.jpg, the 1200 x 630 picture shown when the site is shared.
//
//   node scripts/build-og-image.mjs
//
// Same maths as the app's shader, on the CPU: every pixel is sent back to the sphere and
// reads the relief. Needs Node 24+ (imports TypeScript directly) and ImageMagick (magick).

import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { K, planeToSphere } from '../src/lib/peirce/elliptic.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const WIDTH = 1200
const HEIGHT = 630
const SUPERSAMPLE = 2
const SQUARE_PX = 590 // side of one square of the tiling
const POLE = [815, 315] // where the North Pole sits; the title takes the left
const NAVY = [11, 23, 48]
const TEX_W = 4096
const TEX_H = 2048
const magick = (args, input) => execFileSync('magick', args, { input, maxBuffer: 1 << 28 })

const relief = magick([`${root}src/assets/relief.webp`, '-resize', `${TEX_W}x${TEX_H}!`, '-depth', '8', 'rgb:-'])

// The poster's north view: geographic = rotationZ(-110°) · map frame (see src/lib/peirce/view.ts).
const angle = (-110 * Math.PI) / 180
const cos = Math.cos(angle)
const sin = Math.sin(angle)

const w = WIDTH * SUPERSAMPLE
const h = HEIGHT * SUPERSAMPLE
const scale = (2 * K) / (SQUARE_PX * SUPERSAMPLE)
const out = Buffer.alloc(w * h * 3)
for (let py = 0; py < h; py++) {
  for (let px = 0; px < w; px++) {
    const [mx, my, mz] = planeToSphere(
      K + (px + 0.5 - POLE[0] * SUPERSAMPLE) * scale,
      -(py + 0.5 - POLE[1] * SUPERSAMPLE) * scale,
    )
    const lon = Math.atan2(sin * mx + cos * my, cos * mx - sin * my)
    const lat = Math.asin(Math.max(-1, Math.min(1, mz)))
    const tx = Math.min(TEX_W - 1, Math.floor((lon / (2 * Math.PI) + 0.5) * TEX_W))
    const ty = Math.min(TEX_H - 1, Math.floor((0.5 - lat / Math.PI) * TEX_H))
    // fade to navy on the left, where the title goes
    const shade = 0.9 * Math.max(0, 1 - px / (620 * SUPERSAMPLE)) ** 1.2
    const from = (ty * TEX_W + tx) * 3
    const to = (py * w + px) * 3
    for (let c = 0; c < 3; c++) out[to + c] = relief[from + c] * (1 - shade) + NAVY[c] * shade
  }
}

const bold = '/System/Library/Fonts/Supplemental/Arial Bold.ttf'
const regular = '/System/Library/Fonts/Supplemental/Arial.ttf'
const text = (font, size, fill, x, y, string) => ['-font', font, '-pointsize', size, '-fill', fill, '-annotate', `+${x}+${y}`, string]
magick(
  [
    '-size', `${w}x${h}`, '-depth', '8', 'rgb:-',
    '-resize', `${WIDTH}x${HEIGHT}`,
    '-gravity', 'NorthWest',
    ...text(bold, 82, '#ffffff', 64, 190, 'Planisphère'),
    ...text(bold, 82, '#ff3d7f', 64, 282, 'carré'),
    ...text(regular, 30, '#d5deea', 66, 400, 'La carte du monde qui se pave à l’infini.'),
    ...text(regular, 30, '#d5deea', 66, 440, 'Tournez-la, recentrez-la.'),
    '-strip', '-quality', '86', `${root}public/og-image.jpg`,
  ],
  out,
)
console.log(execFileSync('ls', ['-lh', `${root}public/og-image.jpg`]).toString().trim())
