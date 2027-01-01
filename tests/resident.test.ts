import { expect, it } from 'vitest'
import type { Prototype } from '../src/sim/experiments'
import { architecture, designVariant, Fabric } from '../src/view/fabric'
import { fitted, fixture } from '../src/view/fixtures'
import { foot, hand, motion, move } from '../src/view/gesture'
import { palm, resident, shoulder } from '../src/view/resident'
import { heraldry, insignia, rotor, worksHeight } from '../src/view/works'

it('binds every resident vertex and preserves all pose channels across levels of detail', () => {
  for (let v = 0; v < 4; v++)
    for (let era = 0; era < 4; era++) {
      const near = resident(v, era, 12)
      const distant = resident(v, era, 12, true)
      for (const mesh of [near, distant]) {
        const { joint, position, legs, arms, spine } = mesh.attributes
        expect(position.count).toBe(joint.count)
        expect(position.array.every(Number.isFinite)).toBe(true)
        const bones = new Set(Array.from({ length: joint.count }, (_, i) => joint.getX(i)))
        expect(bones).toEqual(new Set([-2, -1, 0, 1, 2, 3]))
        expect([legs.count, arms.count, spine.count]).toEqual([12, 12, 12])
      }
      expect(distant.index!.count).toBeLessThan(near.index!.count * 0.33)
      near.dispose()
      distant.dispose()
    }
})

it('plants the stance foot as the body travels and adjusts independently on a cross-slope', () => {
  const a = { x: 0, z: 0, yaw: 0, moving: true, carrying: false, working: false, job: 'Build' }
  const m = motion(a, 0, 0)
  m.stride = 1
  const map = { height: (x: number) => 0.19 * x }
  for (let i = 0; i <= 5; i++) {
    a.z = i / 10
    move(m, a, i * 0.1, 0, 1)
    const [hip, bend] = foot(m, -1, map, 0, 1)
    const z = m.z - 0.4 * (Math.sin(hip) + Math.sin(hip + bend))
    const heel = 0.88 + m.drop - 0.4 * (Math.cos(hip) + Math.cos(hip + bend)) - 0.08
    expect(z).toBeCloseTo(0.25, 5)
    expect(heel).toBeCloseTo(map.height(-0.107), 5)
  }
  const before = m.gait
  move(m, a, 1, 0, 1)
  expect(m.gait).toBe(before)
})

it('changes pose and held-tool position with the assignment and leaves the source untouched', () => {
  const a = { x: 1, z: -3, yaw: 0, moving: false, carrying: true, working: false, job: 'Supply' }
  const m = motion(a, 0, 2)
  move(m, a, 1, 2, 1)
  const load = hand(m, 0, 1, true)
  expect(load.x).toBe(1)
  expect(load.z).toBeGreaterThan(a.z + 0.24)
  const task = { ...a, job: 'Build', working: true, carrying: false }
  move(m, task, 2, 2, 1)
  const hit = hand(m, 0, 1)
  move(m, task, 3, 2, 1)
  const lift = hand(m, 0, 1)
  expect(Math.abs(hit.y - lift.y)).toBeGreaterThan(0.1)
  for (const wrist of [hit, lift]) {
    expect(wrist.x).toBeGreaterThan(a.x)
    expect(wrist.y).toBeLessThan(shoulder + shoulder - palm)
  }
  expect(task).toMatchObject({ x: 1, z: -3, yaw: 0 })
})

it('varies urban massing by lot, preserves height across LOD and uses bounded distant meshes', () => {
  const heights = new Set<number>(),
    variants = new Set<number>()
  for (let i = 0; i < 100; i++) variants.add(designVariant('House', 8, 7.45 * i, 7.45, 1))
  expect(variants.size).toBe(6)
  for (const v of variants) {
    const a = architecture('House', 8, v, 7, false)
    const b = architecture('House', 8, v, 7, true)
    for (const geo of [a, b]) {
      geo.computeBoundingBox()
      expect(geo.attributes.pane.count).toBe(geo.attributes.position.count)
      expect(geo.attributes.position.array.every(Number.isFinite)).toBe(true)
      expect(geo.attributes.pane.array.some((x) => x > 0)).toBe(true)
    }
    const h = a.boundingBox!.max.y
    heights.add(h)
    expect(h).toBeCloseTo(b.boundingBox!.max.y, 3)
    expect(b.index!.count).toBeLessThan(a.index!.count)
    expect(a.index!.count / 3).toBeLessThan(1400)
    a.dispose()
    b.dispose()
  }
  expect(heights.size).toBeGreaterThanOrEqual(5)
})

it('only outfits a completed and matching works yard after a real funded output', () => {
  const design: Prototype = {
    adopted: 51,
    batches: 1,
    material: 'stone',
    purpose: 'Tools',
    site: 'Workshop',
    name: 'Ground stone cutters',
    output: 0.53,
    quality: 0.81,
  }
  expect(fitted('Workshop', 7, design, 51)).toBe(true)
  expect(fitted('Workshop', 7, design, 50)).toBe(false)
  expect(fitted('Workshop', 7, { ...design, output: 0 }, 60)).toBe(false)
  expect(fitted('Workshop', 7, { ...design, batches: 0 }, 60)).toBe(false)
  expect(fitted('Forge', 7, design, 60)).toBe(false)
  expect(fitted('Workshop', 6, design, 60)).toBe(false)
  const parts = new Set<number>()
  for (const purpose of ['Irrigation', 'Scaffolding', 'Tools'] as const) {
    const geo = fixture({ ...design, purpose })
    geo.computeBoundingBox()
    const box = geo.boundingBox!
    expect(box.max.x - box.min.x).toBeGreaterThan(0.15)
    expect(box.min.y).toBeGreaterThanOrEqual(0)
    expect(box.max.z).toBeLessThan(2.16)
    parts.add(geo.attributes.position.count)
    geo.dispose()
  }
  expect(parts.size).toEqual(3)
})
it('retains recognisable industrial and civic silhouettes when the camera pulls away', () => {
  const roofs = new Set<number>()
  for (const k of Object.keys(worksHeight) as (keyof typeof worksHeight)[]) {
    for (const far of [true, false]) {
      const mesh = architecture(k, 6, 1, 7, far)
      mesh.computeBoundingBox()
      expect(mesh.attributes.position.array.every(Number.isFinite)).toEqual(true)
      expect(mesh.attributes.pane.count).toEqual(mesh.attributes.position.count)
      expect(Math.abs(mesh.boundingBox!.max.y - worksHeight[k])).toBeLessThan(0.11)
      expect(mesh.index!.count / 3).toBeLessThan(1400)
      if (!far) roofs.add(mesh.boundingBox!.max.y)
      mesh.dispose()
    }
  }
  expect(roofs.size).toEqual(8)
  const patterns = new Set(['Council', 'Republic', 'Dynasty', 'Elders'].map(heraldry))
  expect(patterns.size).toBe(4)
  for (const pattern of patterns) {
    const mark = insignia(new Fabric(), pattern)
    expect(mark.attributes.position.array.every(Number.isFinite)).toEqual(true)
    mark.dispose()
  }
  const wheel = rotor(new Fabric())
  expect(wheel.index!.count / 3).toBeLessThan(100)
  wheel.dispose()
})

it('sequences separate bows, a shared reach and a celebration once per recorded wedding', async () => {
  const { kinPose } = await import('../src/view/actors')
  const pose = (progress: number, side: number) => {
    const intent = kinPose({
      id: 1,
      kind: 'Partner',
      action: 'Wedding gathering',
      heading: (side * Math.PI) / 2,
      moving: false,
      x: 0,
      z: 0,
      grave: 0,
      progress,
    })
    const m = motion(intent, 0, 1)
    move(m, intent, 1, 1, 1)
    return m
  }
  expect(pose(0.135, 1).lean).toBeGreaterThan(pose(0.135, -1).lean + 0.2)
  expect(pose(0.295, -1).lean).toBeGreaterThan(pose(0.295, 1).lean + 0.2)
  expect(pose(0.56, -1).left).toBeCloseTo(pose(0.56, 1).left)
  expect(pose(0.86, -1).openLeft).toBeGreaterThan(1)
  expect(pose(1, -1).openLeft).toBeLessThan(0.1)
})
