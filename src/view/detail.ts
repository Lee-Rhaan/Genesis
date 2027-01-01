import { BufferAttribute, type BufferGeometry, type Vector3 } from 'three'
import type { Island } from '../world/island'
// Refine only the area around a close camera. Fan the first coarse row around
// each boundary so adjacent faces always share the same edge samples.
export function detail(g: BufferGeometry, map: Island) {
  const n = map.n
  const idx = new Uint32Array(6 * n * n)
  const buffer = new BufferAttribute(idx, 1)
  g.setIndex(buffer)
  let lastX = -1,
    lastZ = -1
  return (distance: number, focus: Vector3) => {
    const cx = distance > 86 ? -1000 : Math.round(focus.x / 15) * 15 + map.half
    const cz = distance > 86 ? -1000 : Math.round(focus.z / 15) * 15 + map.half
    if (lastX === cx && lastZ === cz) return
    lastX = cx
    lastZ = cz
    let k = 0
    const write = (a: number, b: number, c: number) => {
      idx[k++] = a
      idx[k++] = b
      idx[k++] = c
    }
    const quad = (a: number, d: number) => {
      write(a, a + n * d, a + d)
      write(a + d, a + n * d, a + (n + 1) * d)
    }
    const fine = (x: number, z: number) => x >= cx - 45 && x < cx + 45 && z >= cz - 45 && z < cz + 45
    for (let z = 0; z < n - 1; z += 3)
      for (let x = 0; x < n - 1; x += 3) {
        const a = x + z * n
        if (map.heights[a] < -9 && focus.y >= 0) continue
        if (fine(x, z)) {
          for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) quad(a + u + n * v, 1)
        } else if (Math.abs(x - cx) <= 48 && Math.abs(z - cz) <= 48) {
          const edge = (start: number, d: number, split: boolean) => {
            if (split) for (let j = 0; j < 3; j++) write(start + j * d, start + (j + 1) * d, a + n + 1)
            else write(start, start + 3 * d, a + n + 1)
          }
          edge(a, n, fine(x - 3, z))
          edge(a + 3 * n, 1, fine(x, z + 3))
          edge(a + 3 * n + 3, -n, fine(x + 3, z))
          edge(a + 3, -1, fine(x, z - 3))
        } else quad(a, 3)
      }
    g.setDrawRange(0, k)
    buffer.clearUpdateRanges()
    buffer.addUpdateRange(0, k)
    buffer.needsUpdate = true
  }
}
