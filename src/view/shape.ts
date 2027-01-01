import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three'
export type Ring = [number, number, number, number, number?, number?]
// A sweep follows its centreline. Elliptic sections permit asymmetric torsos, feet and leaf crowns.
export class Shape {
  points: number[] = []
  colors: number[] = []
  indices: number[] = []
  tri(a: Vector3, b: Vector3, c: Vector3, color: number, tip = color) {
    const i = this.points.length / 3
    this.indices.push(i, i + 1, i + 2)
    this.points.push(...a, ...b, ...c)
    const col = new Color(color)
    this.colors.push(...col, ...col, ...col.set(tip))
  }
  sweep(
    path: Ring[],
    color: number,
    n = 8,
    variation = 0,
    paint?: (i: number, j: number, y: number, c: Color) => void,
  ) {
    const start = this.points.length / 3
    const pos = (i: number) => new Vector3(...path[i].slice(0, 3))
    const cross = new Vector3(1, 0, 0)
    path.forEach(([x, y, z, r, w, c], i) => {
      const axis = pos(Math.min(i + 1, path.length - 1))
        .sub(pos(Math.max(i - 1, 0)))
        .normalize()
      if (Math.abs(axis.dot(cross)) > 0.995) cross.set(0, 0, 1)
      const b = new Vector3().crossVectors(axis, cross).normalize()
      cross.crossVectors(b, axis).normalize()
      for (let j = 0; j < n; j++) {
        const t = (j / n) * Math.PI * 2
        const k = 1 + variation * Math.sin(i * 15 + j * 43 + x * 21 + z * 76)
        const p = new Vector3(x, y, z)
          .addScaledVector(cross, r * k * Math.cos(t))
          .addScaledVector(b, (w ?? r) * k * Math.sin(t))
        this.points.push(...p)
        const col = new Color(c ?? color)
        paint?.(i, j, p.y, col)
        this.colors.push(...col)
        if (i > 0) {
          const l = start + (i - 1) * n + j,
            m = start + (i - 1) * n + ((j + 1) % n)
          this.indices.push(l, m, l + n, m, m + n, l + n)
        }
      }
    })
    return this
  }
  mesh(flat = false) {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.points, 3))
    g.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    g.setIndex(this.indices)
    const out = flat ? g.toNonIndexed() : g
    out.computeVertexNormals()
    return out
  }
}
