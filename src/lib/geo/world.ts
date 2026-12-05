import worldUrl from 'world-atlas/countries-50m.json?url'
import type { World } from './countries'

/** Natural Earth 1:50m countries, fetched as a separate asset rather than inlined in the bundle. */
export async function loadWorld(): Promise<World> {
  const response = await fetch(worldUrl)
  if (!response.ok) throw new Error(`Fond de carte : HTTP ${response.status}`)
  return (await response.json()) as World
}
