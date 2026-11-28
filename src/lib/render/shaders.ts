import { AGM, AGM_STEPS, K } from '../peirce/elliptic'

/** A single triangle covering the whole viewport. */
export const VERTEX_SHADER = `#version 300 es
in vec2 aPosition;
void main() { gl_Position = vec4(aPosition, 0., 1.); }`

const float = (v: number) => v.toExponential(12)

/**
 * Every pixel inverts the projection: plane point w -> cn(w) -> sphere -> lon/lat -> texture.
 * Mirrors src/lib/peirce/elliptic.ts, which is the tested reference.
 */
export const FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform vec2 uResolution;   // device pixels
uniform vec2 uCenter;       // plane point at the viewport centre
uniform float uScale;       // plane units per device pixel
uniform mat3 uRotation;     // map frame -> geographic frame
uniform sampler2D uBasemap; // equirectangular
uniform vec4 uLayers;       // graticule, equator, seams, tissot
uniform float uSingular;

out vec4 outColor;

const float K = ${float(K)};
const float PI = 3.141592653589793;
const float PHI0 = ${float(AGM.phi0)};
const float RATIO[${AGM_STEPS}] = float[${AGM_STEPS}](${AGM.ratio.map(float).join(', ')});
const vec3 ACCENT = vec3(1., .24, .5);

void sncndn(float u, out float s, out float c, out float d) {
  float phi = PHI0 * u;
  for (int i = ${AGM_STEPS - 1}; i >= 0; i--) phi = .5 * (phi + asin(RATIO[i] * sin(phi)));
  s = sin(phi);
  c = cos(phi);
  d = sqrt(1. - .5 * s * s);
}

void main() {
  vec2 w = uCenter + (gl_FragCoord.xy - .5 * uResolution) * uScale;

  float s, c, d, s1, c1, d1;
  sncndn(mod(w.x, 4. * K), s, c, d);
  sncndn(mod(w.y, 4. * K), s1, c1, d1);
  // z = cn(w) = num / den, then inverse stereographic without dividing by zero at the poles
  vec2 num = vec2(c * c1, -s * d * s1 * d1);
  float den = c1 * c1 + .5 * s * s * s1 * s1;
  float n2 = dot(num, num), den2 = den * den;
  vec3 g = uRotation * (vec3(2. * num * den, den2 - n2) / max(den2 + n2, 1e-30));
  float lon = atan(g.y, g.x), lat = asin(clamp(g.z, -1., 1.));

  // Texture gradients taken from whichever parametrisation is continuous here,
  // so the antimeridian does not show up as a mip-level seam.
  vec2 uv = vec2(lon / (2. * PI) + .5, .5 - lat / PI);
  vec2 uvShifted = vec2(fract(uv.x + .5) - .5, uv.y);
  vec2 dx = dFdx(uv), dy = dFdy(uv), dxS = dFdx(uvShifted), dyS = dFdy(uvShifted);
  if (dot(dxS, dxS) + dot(dyS, dyS) < dot(dx, dx) + dot(dy, dy)) { dx = dxS; dy = dyS; }
  vec3 color = textureGrad(uBasemap, uv, dx, dy).rgb;

  float lonDeg = degrees(lon), latDeg = degrees(lat);
  float pxLon = 360. * (abs(dx.x) + abs(dy.x)); // degrees per pixel
  float pxLat = 180. * (abs(dx.y) + abs(dy.y));

  if (uLayers.x > .5) {
    const float STEP = 15.;
    float parallels = 1. - smoothstep(0., 1.5 * pxLat, abs(fract(latDeg / STEP + .5) - .5) * STEP);
    float meridians = 1. - smoothstep(0., 1.5 * pxLon, abs(fract(lonDeg / STEP + .5) - .5) * STEP);
    meridians *= 1. - smoothstep(80., 86., abs(latDeg));
    color = mix(color, vec3(1.), .22 * max(parallels, meridians));
  }

  if (uLayers.w > .5) { // Tissot indicatrices: 4° circles every 30°
    float cLat = radians(clamp(floor(latDeg / 30.) * 30. + 15., -75., 75.));
    float cLon = radians(floor(lonDeg / 30. + .5) * 30.);
    vec3 centre = vec3(cos(cLat) * cos(cLon), cos(cLat) * sin(cLon), sin(cLat));
    float angle = degrees(acos(clamp(dot(g, centre), -1., 1.)));
    float px = max(pxLat, 1e-6);
    color = mix(color, ACCENT, .45 * (1. - smoothstep(4. - px, 4. + px, angle)));
    color = mix(color, ACCENT, 1. - smoothstep(0., 1.5 * px, abs(angle - 4.)));
  }

  if (uLayers.y > .5) color = mix(color, vec3(1.), .85 * (1. - smoothstep(pxLat, 2.5 * pxLat, abs(latDeg))));

  if (uLayers.z > .5) { // square edges
    vec2 t = mod(w + vec2(0., K), 2. * K);
    vec2 edge = min(t, 2. * K - t) / uScale;
    color = mix(color, vec3(1.), .7 * (1. - smoothstep(.5, 1.5, min(edge.x, edge.y))));
  }

  if (uSingular > .5) { // edge midpoints: w = (0, 0) and (K, K) mod 2K
    vec2 a = mod(w, 2. * K), b = mod(w + K, 2. * K);
    float r = min(length(min(a, 2. * K - a)), length(min(b, 2. * K - b)));
    color = mix(color, ACCENT, .9 * (1. - smoothstep(0., .07 * K, r)));
  }

  outColor = vec4(color, 1.);
}`
