import { BufferGeometry, Frustum, Matrix4, OrthographicCamera, Vector3 } from 'three'
import { it, expect } from 'vitest'
import { detail } from '../src/view/detail'
import type { Island } from '../src/world/island'

it('culls terrain outside the camera and updates submerged faces without moving focus', () => {
  const camera = new OrthographicCamera(-28, 28, 28, -28, 0.1, 240)
  const g = new BufferGeometry()
  const n = 217
  const terrain = { n, half: 108, heights: new Float32Array(n * n).fill(-15) }
  const draw = detail(g, terrain as Island)
  const focus = new Vector3()
  const look = (x: number) => {
    camera.position.set(x, 100, 0)
    camera.lookAt(x, 0, 0)
    camera.updateMatrixWorld()
    return new Frustum().setFromProjectionMatrix(
      new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
  }
  const first = look(0)
  draw(100, focus, first, false, false)
  expect(g.drawRange.count).toBe(0)
  draw(100, focus, first, false, true)
  expect(g.drawRange.count).toBeGreaterThan(0)
  expect(g.drawRange.count).toBeLessThan(72 * 72 * 6)
  const indices = g.index!.array.slice(0, g.drawRange.count)
  expect(indices).toContain(108 * n + 108)
  expect(Math.max(...indices)).toBeLessThan(n * n)
  draw(100, focus, look(600), false, true)
  expect(g.drawRange.count).toBe(0)
  draw(100, focus, first, false, true)
  expect(g.drawRange.count).toBe(indices.length)
})
