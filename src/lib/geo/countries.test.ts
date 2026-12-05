import { describe, expect, it } from 'vitest'
import world from 'world-atlas/countries-50m.json'
import { vectorToLonLat } from '../peirce/mat3'
import { buildCountries, findCountry, type World } from './countries'

const countries = buildCountries(world as unknown as World)
const nameAt = (lon: number, lat: number) => findCountry(countries, lon, lat)?.name

describe('countries', () => {
  it('names countries in French', () => {
    expect(nameAt(2.35, 48.85)).toBe('France')
    expect(nameAt(10, 51)).toBe('Allemagne')
    expect(nameAt(-100, 40)).toBe('États-Unis')
    expect(nameAt(21, 42.6)).toBe('Kosovo')
  })

  it('returns nothing over the ocean', () => {
    expect(nameAt(-30, 0)).toBeUndefined()
    expect(nameAt(-150, -40)).toBeUndefined()
  })

  it('handles countries straddling the antimeridian', () => {
    expect(nameAt(175, 67)).toBe('Russie')
    expect(nameAt(-175, 66)).toBe('Russie')
    expect(nameAt(0, 66)).toBeUndefined()
  })

  it('anchors a label on the largest landmass', () => {
    const france = countries.find((c) => c.name === 'France')!
    const [lon, lat] = vectorToLonLat(france.anchor)
    expect(lon).toBeGreaterThan(-5) // metropolitan France, not French Guiana
    expect(lon).toBeLessThan(8)
    expect(lat).toBeGreaterThan(42)
  })

  it('sorts by decreasing area', () => {
    expect(countries.slice(0, 2).map((c) => c.name)).toEqual(['Russie', 'Antarctique'])
  })
})
