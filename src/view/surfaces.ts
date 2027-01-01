import { CanvasTexture, DataTexture, LinearFilter, RedFormat, RepeatWrapping } from 'three'
import type { Island } from '../world/island'
import { Random } from '../world/math'

// Terrain and water each use a texture made once per world. The red channel
// stores clumps and leaf litter, green is a separate pebble height field.
// Both are sampled in metres, with a second rotated octave to disguise tiling.
export function groundCover(seed: number) {
  const sheet = document.createElement('canvas')
  sheet.width = sheet.height = 256
  const p = sheet.getContext('2d')!
  p.fillStyle = 'rgb(121 125 0)'
  p.fillRect(0, 0, 256, 256)
  const random = new Random(seed + 1137)
  const rand = random.range
  for (let i = 0; i < 490; i++) {
    const x = rand(0, 256),
      z = rand(0, 256)
    const a = rand(-Math.PI, Math.PI),
      length = rand(2, 7),
      light = rand(97, 190)
    for (let l = 0; l < 8; l++) {
      const sx = x + rand(-2, 2),
        sz = z + rand(-2, 2)
      const u = a + rand(-1, 1),
        d = length * rand(0.54, 1.5)
      p.fillStyle = 'rgb(' + Math.round(light + rand(-46, 46)) + ' 125 0)'
      p.beginPath()
      p.moveTo(sx, sz)
      p.lineTo(sx + Math.cos(u) * d, sz + Math.sin(u) * d)
      p.lineTo(sx - Math.sin(u) * 1.83, sz + Math.cos(u) * 1.83)
      p.fill()
    }
  }
  for (let j = 0; j < 410; j++) {
    const x = rand(0, 256),
      z = rand(0, 256)
    const a = rand(-Math.PI, Math.PI),
      w = rand(0.75, 4.15),
      h = w * rand(0.47, 0.946)
    p.fillStyle = 'rgb(112 64 0)'
    p.beginPath()
    p.ellipse(x + 0.32, z + 0.86, w * 1.16, h * 1.07, a, 0, Math.PI * 2)
    p.fill()
    p.fillStyle = 'rgb(' + Math.round(rand(105, 161)) + ' ' + Math.round(rand(160, 230)) + ' 0)'
    p.beginPath()
    p.ellipse(x, z, w, h, a, 0, Math.PI * 2)
    p.fill()
  }
  const texture = new CanvasTexture(sheet)
  texture.wrapS = texture.wrapT = RepeatWrapping
  return texture
}

// A single unsigned byte per one-metre terrain sample. Preserve the full
// ocean gradient in the coarser water lattice and only refine the shallows.
// The 12m window gives a ~4.7cm waterline resolution.
export function shoals(map: Island) {
  const data = new Uint8Array(map.waters.length)
  for (let j = 0; j < data.length; j++)
    data[j] = Math.min(255, Math.max(0, Math.round((map.waters[j] - map.heights[j] + 1) * 21.25)))
  const texture = new DataTexture(data, map.n, map.n, RedFormat)
  texture.magFilter = texture.minFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}
