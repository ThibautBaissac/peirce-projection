import type { Mat3 } from '../peirce/mat3'
import { FRAGMENT_SHADER, VERTEX_SHADER } from './shaders'

export interface Layers {
  graticule: boolean
  equator: boolean
  seams: boolean
  tissot: boolean
  singular: boolean
}

export interface Frame {
  /** Plane point at the viewport centre. */
  center: [number, number]
  /** Plane units per CSS pixel. */
  scale: number
  /** Map frame -> geographic frame. */
  rotation: Mat3
  layers: Layers
}

export interface Renderer {
  /** Largest texture side the GPU accepts, capped to what the basemap needs. */
  readonly maxTextureSize: number
  setBasemap(source: TexImageSource): void
  /** Matches the drawing buffer to the canvas CSS size. Returns the device pixel ratio used. */
  resize(): number
  render(frame: Frame): void
  dispose(): void
}

const UNIFORMS = ['uResolution', 'uCenter', 'uScale', 'uRotation', 'uBasemap', 'uLayers', 'uSingular'] as const

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)!
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(`Shader: ${gl.getShaderInfoLog(shader)}`)
  }
  return shader
}

export function createRenderer(canvas: HTMLCanvasElement): Renderer {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false })
  if (!gl) throw new Error('WebGL2 indisponible dans ce navigateur.')

  const program = gl.createProgram()!
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER))
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER))
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`Link: ${gl.getProgramInfoLog(program)}`)
  }
  gl.useProgram(program)

  const uniform = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)])) as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >

  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const position = gl.getAttribLocation(program, 'aPosition')
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

  const texture = gl.createTexture()
  let hasBasemap = false
  let dpr = 1

  return {
    maxTextureSize: Math.min(8192, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number),

    setBasemap(source) {
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic')
      if (anisotropy) {
        const max = gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number
        gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, max))
      }
      hasBasemap = true
    },

    resize() {
      dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(canvas.clientWidth * dpr)
      canvas.height = Math.round(canvas.clientHeight * dpr)
      return dpr
    },

    render({ center, scale, rotation, layers }) {
      if (!hasBasemap) return
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(uniform.uResolution, canvas.width, canvas.height)
      gl.uniform2f(uniform.uCenter, center[0], center[1])
      gl.uniform1f(uniform.uScale, scale / dpr)
      gl.uniformMatrix3fv(uniform.uRotation, false, rotation)
      gl.uniform4f(uniform.uLayers, +layers.graticule, +layers.equator, +layers.seams, +layers.tissot)
      gl.uniform1f(uniform.uSingular, +layers.singular)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },

    dispose() {
      gl.deleteTexture(texture)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
    },
  }
}
