import coarseUrl from 'world-atlas/countries-110m.json?url'
import fineUrl from 'world-atlas/countries-50m.json?url'
import type { World } from './countries'

const URLS = { '110m': coarseUrl, '50m': fineUrl }

/** Natural Earth countries, fetched as separate assets rather than inlined in the bundle. */
export async function loadWorld(resolution: keyof typeof URLS): Promise<World> {
  const response = await fetch(URLS[resolution])
  if (!response.ok) throw new Error(`Contours ${resolution} : HTTP ${response.status}`)
  return (await response.json()) as World
}
