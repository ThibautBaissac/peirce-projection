// Orientations of the Earth relative to the map frame (map frame -> geographic frame).
//
// On screen, with y up: right is the map frame's -x and up is its -y.

import { cross, lonLatToVector, multiply, rotationZ, transpose, vectorToLonLat, type Mat3 } from './mat3'

/**
 * The poster's recto: North Pole at the centre, and the four singular points
 * in the oceans at 20°W, 70°E, 160°E and 110°W (PROJ: +proj=peirce_q +lon_0=25 +shape=square).
 */
export const NORTH_VIEW: Mat3 = rotationZ(-110)

/** Square recentred on (lon, lat), north up at the centre. */
export function centeredView(lon: number, lat: number): Mat3 {
  const g = lonLatToVector(lon, lat)
  const l = (lon * Math.PI) / 180
  const east: [number, number, number] = [-Math.sin(l), Math.cos(l), 0]
  const north = cross(g, east)
  return [-east[0], -east[1], -east[2], -north[0], -north[1], -north[2], ...g]
}

/** A view as three angles in degrees: the place at the square's centre, and the roll around it. */
export type ViewAngles = [lon: number, lat: number, roll: number]

export function viewFromAngles([lon, lat, roll]: ViewAngles): Mat3 {
  return multiply(centeredView(lon, lat), rotationZ(roll))
}

export function anglesFromView(view: Mat3): ViewAngles {
  let [lon, lat] = vectorToLonLat([view[6], view[7], view[8]])
  if (Math.abs(lat) > 90 - 1e-9) lon = 0 // longitude is meaningless at a pole: the roll carries it
  const rolled = multiply(transpose(centeredView(lon, lat)), view)
  return [lon, lat, (Math.atan2(rolled[1], rolled[0]) * 180) / Math.PI]
}
