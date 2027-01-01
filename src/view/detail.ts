import { BufferAttribute, type BufferGeometry, type Frustum, Sphere, Vector3 } from 'three'
import type { Island } from '../world/island'
// Refine only the area around a close camera. Fan the first coarse row around
// each boundary so adjacent faces always share the same edge samples.
export function detail(g: BufferGeometry, map: Island) {
  const n = map.n
  const idx = new Uint32Array(6 * n * n)
  const buffer = new BufferAttribute(idx, 1)
  g.setIndex(buffer)
  // A tile contains whole coarse faces, including the shared row and column.
  // The expanded exit radius avoids frequent index uploads at a frustum edge.
  const side = 36,
    tiles: { bound: Sphere; radius: number; start: number; end: number; visible: boolean }[] = []
  for (let z = 0; z < n - 1; z += side) {
    for (let x = 0; x < n - 1; x += side) {
      const start = x + z * n
      let lo = Infinity,
        hi = -Infinity
      for (let i = start; i <= start + n * side; i += n)
        for (let j = i; j <= i + side; ++j) {
          lo = Math.min(lo, map.heights[j])
          hi = Math.max(hi, map.heights[j])
        }
      const radius = Math.hypot(side, side, hi - lo) * 0.5
      const bound = new Sphere(
        new Vector3(x + side / 2 - map.half, (hi + lo) / 2, z + side / 2 - map.half),
        radius,
      )
      tiles.push({ bound, radius, start, end: start + n * side, visible: false })
    }
  }
  let lastX = -1,
    lastZ = -1,
    submerged = false
  return (distance: number, focus: Vector3, frustum: Frustum, shadows: boolean, underwater: boolean) => {
    let dirty = submerged !== underwater
    submerged = underwater
    for (const tile of tiles) {
      tile.bound.radius = tile.radius + (tile.visible ? 15 : 3)
      const visible =
        frustum.intersectsSphere(tile.bound) ||
        (shadows && tile.bound.center.distanceToSquared(focus) < 90 * 90)
      if (visible !== tile.visible) dirty = true
      tile.visible = visible
    }
    const cx = distance > 86 ? -1000 : Math.round(focus.x / 15) * 15 + map.half
    const cz = distance > 86 ? -1000 : Math.round(focus.z / 15) * 15 + map.half
    if (!dirty && lastX === cx && lastZ === cz) return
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
    for (const tile of tiles) {
      if (!tile.visible) continue
      for (let row = tile.start; row < tile.end; row += n * 3)
        for (let a = row; a < row + side; a += 3) {
          if (map.heights[a] < -9 && !submerged) continue
          const x = a % n,
            z = (a - x) / n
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
    }
    g.setDrawRange(0, k)
    buffer.clearUpdateRanges()
    buffer.addUpdateRange(0, k)
    buffer.needsUpdate = true
  }
}
