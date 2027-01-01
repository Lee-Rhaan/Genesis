import {
  type BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  type Frustum,
  InstancedMesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  type Scene,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three'
import { formation, freightId, scenes, shipment } from '../presentation/activity'
import { lifeScene } from '../sim/lives'
import type { State } from '../sim/model'
import { costs, type Plot, population, type Society } from '../sim/society'
import type { Monument } from '../sim/traditions'
import { capability, electrified, phase, style } from '../sim/urban'
import type { Island } from '../world/island'
import { clamp, dist, type Point } from '../world/math'
import { activeForm, assignment, type Character, kinPose } from './actors'
import { grain } from './architecture'
import { architecture, designVariant, Fabric, scaleOf } from './fabric'
import { facades } from './facades'
import { fitted, fixture } from './fixtures'
import { rocket, standard, track, wagon } from './freight'
import { gesture, hand, type Intent, type Motion, motion, move } from './gesture'
import { institution, lost, rites } from './institutions'
import { plane, vessel } from './landmarks'
import { cottage, remnant, surround, tradition } from './localCraft'
import { abilityFX, book } from './manifestations'
import { familyScenes } from './memorials'
import { equip } from './muster'
import { activity, network } from './paths'
import { breadth, dress, form, stature } from './portrait'
import { channels, citizens, figureDepth, resident } from './resident'
import { road } from './road'
import { effigy, sculpture } from './sculpture'
import { Shape } from './shape'
import { Stagecraft } from './stagecraft'
import { axle, furnace, heraldry, insignia, rotor } from './works'

function firelight() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, '#fff4a6')
  gradient.addColorStop(0.14, '#ffae41')
  gradient.addColorStop(0.42, '#ff822153')
  gradient.addColorStop(1, '#ff771000')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  return new SpriteMaterial({ map: new CanvasTexture(canvas), transparent: true, depthWrite: false })
}

import type { Contact } from './contact'
export function villages(scene: Scene, map: Island, contact: Contact) {
  const depth = figureDepth()
  const mat = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  const batches = new Map<string, InstancedMesh>()
  let frame = 0,
    lastTick = -1,
    sampledAt = -1,
    lastMotion = -1,
    advancing = false
  const light = firelight(),
    lights: Sprite[] = []
  const dummy = new Object3D(),
    color = new Color(),
    p = new Vector3()
  const streets = network(map)
  const api = {
    picks: new Map<number, Vector3>(),
    objects: new Map<string, Vector3>(),
    routes: streets,
    roadLength: 0,
    unreachable: 0,
    blocked: 0,
    buildings: 0,
    people: 0,
    draw,
    dispose() {
      stage.dispose()
      light.map?.dispose()
      light.dispose()
      depth.dispose()
      unlit.dispose()
      lit.dispose()
      bodyMaterial.dispose()
      spectre.dispose()
      for (const v of lights) scene.remove(v)
    },
  }
  function batch(
    k: string,
    geo: () => BufferGeometry,
    m: MeshBasicMaterial | MeshLambertMaterial = mat,
    max = 256,
  ) {
    const old = batches.get(k)
    if (old) return old
    const mesh = new InstancedMesh(geo(), m, max)
    mesh.count = 0
    mesh.castShadow = k !== 'trail' && k !== 'smoke' && !k.startsWith('person')
    if (k.startsWith('person') && !k.endsWith('-distant')) {
      mesh.castShadow = true
      mesh.customDepthMaterial = depth
    }
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    mesh.userData.groups = []
    batches.set(k, mesh)
    scene.add(mesh)
    return mesh
  }
  const stage = new Stagecraft(map, batch, api.objects)
  const darkness = { value: 0 }
  const lit = facades(darkness),
    unlit = facades({ value: 0 })
  const streetLight = batch('lamp', () => {
    const f = new Fabric()
    f.box(0, -0.28, 0, 0.085, 3.06, 0.085, 0x283942)
    f.box(0.24, 2.72, 0, 0.58, 0.075, 0.11, 0x233444)
    f.box(0.48, 2.64, 0, 0.28, 0.09, 0.28, 0xffdfab)
    f.box(0, 0.16, 0, 0.21, 0.38, 0.21, 0x364656)
    return f.mesh()
  })
  const cable = batch(
    'line',
    () => {
      const f = new Fabric()
      f.box(0, 0, 0, 0.037, 0.043, 1, 0x323338)
      return f.mesh()
    },
    mat,
    3200,
  )
  const sails = batch('wind', () => {
    const f = new Fabric()
    for (const i of [-1, 1]) {
      f.box(0.09, 1.26 * i, 0, 0.31, 2.36, 0.09, 0xf4dfab)
      f.box(1.26 * i, -0.09, 0, 2.36, 0.31, 0.09, 0xf4dfab)
    }
    f.box(0, -0.18, 0, 0.32, 0.36, 0.36, 0x69321d)
    return f.mesh()
  })
  const roadTone = new Color()

  const asphalt = 0x55606a,
    paving = 0xb2a48f
  let surface = 0x9c7443
  const roadTint = new Color()
  const park = batch(
    'paving',
    () => new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new MeshLambertMaterial({ color: 0xffffff }),
    3200,
  )
  const cornstalk = batch('channel', () => {
    const f = new Fabric()
    f.box(0, 0.205, 0, 0.18, 0.055, 4, 0x44989e)
    return f.mesh()
  })
  const bodyMaterial = citizens(),
    spectre = citizens(true)
  const walk = new Map<string, Motion>()
  const hoe = batch('hoe', () => {
    const h = new Fabric()
    h.box(0, -0.78, 0, 0.047, 1.19, 0.047, 0x9e6736)
    h.box(0, -0.806, 0.097, 0.15, 0.046, 0.23, 0x354151)
    return h.mesh()
  })
  const rod = batch('rod', () =>
    new Shape()
      .sweep(
        [
          [0, -0.14, 0, 0.031],
          [0, 0.9, 0, 0.022],
          [0, 1.64, 0.08, 0.009],
          [0, 1.93, 0.17, 0.004],
        ],
        0xa97739,
        5,
      )
      .mesh(),
  )
  const rail = batch('rail', track, mat, 2400),
    train = batch('freight', () => wagon(true)),
    cart = batch('wagon', () => wagon(false)),
    banner = batch('standard', standard),
    relay = batch('rocket', rocket)
  const mallet = batch('mallet', () => {
    const m = new Fabric()
    m.box(0, -0.2, 0, 0.05, 0.52, 0.05, 0xad7b45)
    m.box(0, 0.27, 0, 0.13, 0.13, 0.31, 0x475460)
    return m.mesh()
  })
  const aircraft = batch('plane', plane)
  const ship = batch('ship', vessel)
  const cream = new Color(0xffdfbe)
  const trail = batch('trail', () => new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), road(), 4800)
  const sack = batch('pack', () =>
    new Shape()
      .sweep(
        [
          [0, -0.22, 0, 0.128],
          [0, 0.1, 0, 0.18],
          [0, 0.22, 0, 0.065],
        ],
        0xac7338,
      )
      .mesh(),
  )
  const smoke = batch(
    'smoke',
    () =>
      new Shape()
        .sweep(
          [
            [0, -0.6, 0, 0.1],
            [0, 0, 0, 0.65],
            [0, 0.64, 0, 0.01],
          ],
          0xffffff,
          6,
          0.18,
        )
        .mesh(),
    new MeshBasicMaterial({ color: 0xf7ebdf, transparent: true, opacity: 0.135, depthWrite: false }),
  )
  function put(b: InstancedMesh, x: number, y: number, z: number, yaw = 0, w = 1, h = w, d = w, id = 0) {
    if (b.count >= b.instanceMatrix.count) return
    dummy.position.set(x, y, z)
    dummy.rotation.set(0, yaw, 0)
    if (b === trail || b === park || b === rail || b === train || b === cart) {
      const dx = Math.sin(yaw) * 0.5,
        dz = Math.cos(yaw) * 0.5
      dummy.rotation.order = 'YXZ'
      dummy.rotation.x = -Math.atan(map.height(x + dx, z + dz) - map.height(x - dx, z - dz))
      dummy.rotation.z = Math.atan(map.height(x + dz, z - dx) - map.height(x - dz, z + dx))
    }
    dummy.scale.set(w, h, d)
    dummy.updateMatrix()
    b.userData.groups[b.count] = id
    b.setMatrixAt(b.count++, dummy.matrix)
  }
  let lightIndex = 0
  function sprite(x: number, y: number, z: number, size: number) {
    const l = lights[lightIndex] ?? new Sprite(light)
    if (!lights[lightIndex]) {
      scene.add(l)
      lights.push(l)
    }
    lightIndex++
    l.visible = true
    l.position.set(x, y, z)
    l.scale.setScalar(size)
  }
  function path(a: Point, b: Point, width: number) {
    const n = Math.ceil(dist(a, b) / 1.15),
      yaw = Math.atan2(b.x - a.x, b.z - a.z)
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5) / n,
        x = a.x + (b.x - a.x) * u,
        z = a.z + (b.z - a.z) * u
      if (map.habitable(x, z) && trail.count < 4800) {
        const y = map.height(x, z)
        if (width >= 1.35 && park.count < 3200) {
          put(park, x, y + 0.055, z, yaw, width + 0.48, 1, 1.48)
          park.setColorAt(park.count - 1, roadTone.setHex(0xb6ae9d))
        }
        put(trail, x, y + 0.076, z, yaw, width, 1, 1.38)
        trail.setColorAt(trail.count - 1, roadTint.setHex(surface))
      }
    }
  }
  function draw(s: State, eye: Vector3, frustum: Frustum, t: number, day: number, layer: number) {
    frame++
    // Only interpolate the most recent ordinary step. Never extrapolate through a
    // plan boundary, a travel interruption, a pause or a historical transition.
    if (t < lastMotion) walk.clear()
    if (s.tick !== lastTick) {
      advancing = s.tick === lastTick + 1
      if (s.tick < lastTick || s.tick - lastTick > 90) walk.clear()
      sampledAt = t
      lastTick = s.tick
    }
    const poseTick = advancing && t > lastMotion ? s.tick - 1 + clamp((t - sampledAt) * 10) : s.tick
    lastMotion = t
    for (const b of batches.values()) b.count = 0
    for (const l of lights) l.visible = false
    api.picks.clear()
    api.blocked = 0
    lightIndex = api.buildings = api.people = 0
    const terrain = (a: Point) => map.height(a.x, a.z)
    api.objects.clear()
    stage.update(eye, frustum, t, poseTick)
    api.unreachable = api.roadLength = 0
    darkness.value = clamp((0.72 - day) * 2.2)
    if (walk.size > 512) walk.clear()
    const actor = (
      id: string,
      seed: number,
      variant: number,
      age: number,
      tint: Color,
      size: number,
      a: Intent,
      owner: number,
      lift = 0,
      look?: Character,
    ) => {
      const { x, z } = a
      const y = map.height(x, z)
      p.set(x, y + lift + size * 0.95, z)
      const range = eye.distanceTo(p)
      if (range > 130 * Math.max(1, size) || !stage.visible(x, p.y, z, 130 * Math.max(1, size), size))
        return
      const c = look?.human
      if (look) {
        const center = p.clone()
        api.picks.set(look.member, center)
        api.objects.set('named' + look.member, center)
      }
      const far = range > 33 * Math.max(1, size)
      const width = breadth(c)
      const spectral = look?.mode === form.spirit || look?.mode === form.invisible
      const b = batch(
        (spectral ? 'mist-' : 'person-') + age + '-' + variant + (far ? '-distant' : ''),
        () => resident(variant, age, 96, far),
        spectral ? spectre : bodyMaterial,
        96,
      )
      if (spectral) b.castShadow = false
      if (b.count >= b.instanceMatrix.count) return
      const m = walk.get(id) ?? motion(a, t, seed)
      walk.set(id, m)
      move(m, a, t, seed, size)
      const i = b.count
      put(b, x, y + lift, z, m.yaw, size * width, size, size, owner)
      b.setColorAt(i, dress(b.geometry, i, look?.mode ?? form.living, seed, tint, c))
      gesture(b.geometry, i, m, map, y, size, seed)
      api.people++
      if (range < 65 && lift < 0.21 && lift > -0.09) {
        contact.shadow(map, x, z, 0.64 * size, Math.max(lift, 0.058))
        if (range < 16) contact.shadow(map, x, z, 0.29 * size, Math.max(lift, 0.056))
      }
      if (a.job === 'Guard' || a.job === 'Fight') {
        if (range < 69)
          equip(
            stage,
            m,
            y + lift,
            tint.getHex(),
            s.age.polities[owner]?.adopted.includes('Smelting'),
            a.job === 'Fight',
          )
        return
      }
      if (c?.gift && look?.mode !== form.undead && look?.mode !== form.spirit)
        abilityFX(stage, s, c, m, y + lift, size, width)
      if (!far && a.working && (a.job === 'Study' || a.job === 'Teaching' || a.job === 'Discovery'))
        book(stage, m, y + lift, size, width)
      if (!far && c && look?.mode === form.living)
        rites(stage, s.age.realm.myth, c.id, m, y + lift, size, width, a.job, a.working)
      if (a.carrying) {
        const h = hand(m, y + lift, size, true)
        put(sack, h.x, h.y, h.z, m.yaw, size)
      } else if (!far && a.working) {
        const tool =
          a.job === 'Build' ? mallet : a.job === 'Fish' ? rod : a.job === 'Farm' ? hoe : undefined
        if (!tool || tool.count >= tool.instanceMatrix.count) return
        const h = hand(m, y + lift, size, false, width)
        put(tool, h.x, h.y, h.z, m.yaw, size)
        const angle = m.right + m.flex + m.lean
        dummy.rotateX(tool === mallet ? angle + 2.27 : tool === rod ? angle + 1.86 : angle - 0.19)
        dummy.updateMatrix()
        tool.setMatrixAt(tool.count - 1, dummy.matrix)
      }
    }
    const structure = (b: Plot, g?: Society, index = -1, door?: Point, grid = false, level = 0) => {
      const y = terrain(b)
      const distance = eye.distanceTo(p.set(b.x, y + 1, b.z))
      if (distance > 440) return
      const l = g ? (b.kind === 'Camp' ? level : style(s, g, b)) : 0
      const v = designVariant(b.kind, l, b.x, b.z, g?.id ?? 0)
      const rise = scaleOf(b.kind, l, v)
      if (
        !frustum.containsPoint(p) &&
        !frustum.containsPoint(p.set(b.x, y + rise, b.z)) &&
        distance > 54
      )
        return
      const yaw = door
        ? Math.atan2(door.x - b.x, door.z - b.z)
        : g
          ? Math.atan2(g.x - b.x, g.z - b.z)
          : 0
      const progress = g ? phase(b) : b.kind === 'Temple' ? 7 : 2
      if (!g && b.kind !== 'Temple') {
        remnant(stage, b, y)
        if (distance < 78) contact.shadow(map, b.x, b.z, 2.44)
        return
      }
      const vernacular =
        g && progress === 7 && b.kind === 'Hut' && l < 2 ? tradition(map, b, g.id) : undefined
      const crafted = vernacular && vernacular !== 'Wattle' && v !== 0 ? vernacular : undefined
      const far = distance > 115
      const core = [
        'Camp',
        'Well',
        'Field',
        'Market',
        'Mill',
        'Temple',
        'Bastion',
        'Observatory',
        'Launchpad',
      ].includes(b.kind)
      const facade = !core && progress === 7 && !(b.kind === 'Hut' && l < 2)
      const powered = grid && facade
      const variant = core && b.kind !== 'Market' && b.kind !== 'Camp' ? 0 : v
      const key = [
        b.kind,
        core && progress === 7 ? (b.kind === 'Camp' && l > 1 ? 2 : 0) : l,
        variant,
        progress,
        far && (!core || b.kind === 'Camp'),
        powered,
        crafted,
      ].join('-')
      const mesh = batch(
        key,
        () => (crafted ? cottage(crafted, v, far) : architecture(b.kind, l, variant, progress, far)),
        powered ? lit : facade ? unlit : mat,
        128,
      )
      mesh.userData.usedAt = frame
      const scale = b.kind === 'Temple' && progress === 7 ? 1.25 : 1
      put(mesh, b.x, y, b.z, yaw, scale, scale, scale, g?.id)
      mesh.setColorAt(
        mesh.count - 1,
        color.set(g ? 0xffffff : 0x776c5f).multiplyScalar(0.94 + 0.055 * Math.cos(b.x)),
      )
      if (g && index >= 0 && distance < 128)
        api.objects.set(
          'plot:' + g.id + ':' + index,
          new Vector3(b.x, y + Math.max(1, rise * 0.52), b.z),
        )
      api.buildings++
      if (distance < 118) contact.shadow(map, b.x, b.z, 3.26)
      if (!g || progress !== 7) return
      if (distance < 94) surround(stage, b, y, yaw, l, v, g.color)
      if (b.kind === 'Field') {
        put(
          batch('grain', grain),
          b.x,
          y + 0.22,
          b.z,
          yaw - 0.785,
          1,
          0.24 + Math.min(14, b.crop) * 0.091,
          1,
          g.id,
        )
        if (g.crafts.includes('Irrigation'))
          for (const side of [-1, 1])
            put(cornstalk, b.x + side * 1.83 * Math.cos(yaw), y, b.z - side * 1.83 * Math.sin(yaw), yaw)
      }
      const polity = s.age.polities[g.id]
      if (
        distance < 167 &&
        ['Hall', 'Library', 'School', 'Observatory', 'Temple', 'Camp', 'Workshop'].includes(b.kind)
      )
        institution(stage, s.age.realm.myth, b, g.id, y, yaw, level > 1, s.age.realm.reveal)
      if (b.kind === 'Hall' && distance < 150) {
        const mark = heraldry(polity.government)
        const pennant = batch('hall-' + mark, () => insignia(new Fabric(), mark), mat, 96)
        put(
          pennant,
          b.x - 0.17 * Math.sin(yaw),
          y,
          b.z - 0.17 * Math.cos(yaw),
          0.38 + 0.086 * Math.sin(t * 1.45 + b.x),
          1,
          1,
          1,
          g.id,
        )
        pennant.setColorAt(pennant.count - 1, color.set(g.color).lerp(cream, 0.13))
      }
      if (distance < 63 && polity.experiment) {
        for (const spec of polity.experiment.designs) {
          if (!fitted(b.kind, progress, spec, s.tick)) continue
          const equipment = batch(
            'equipment-' + spec.material + spec.purpose,
            () => fixture(spec),
            mat,
            64,
          )
          put(equipment, b.x, y, b.z, yaw, 1, 1, 1, g.id)
        }
      }
      if (b.kind === 'Dynamo' && distance < 115) {
        const wheel = batch('armature', () => rotor(new Fabric()))
        put(wheel, b.x + Math.sin(yaw) * axle.z, y + axle.y, b.z + Math.cos(yaw) * axle.z, yaw)
        if (grid && polity.power > 0) {
          dummy.rotateZ(2.74 * t)
          dummy.updateMatrix()
          wheel.setMatrixAt(wheel.count - 1, dummy.matrix)
        }
      }
      if (distance > 150) return
      if (b.kind === 'Mill') {
        put(sails, b.x + Math.sin(yaw) * 1.95, y + 4.1, b.z + Math.cos(yaw) * 1.95, yaw)
        dummy.rotateZ(0.58 * t)
        dummy.updateMatrix()
        sails.setMatrixAt(sails.count - 1, dummy.matrix)
      }
      const flame = b.kind === 'Camp' && level < 2 && g.crafts.includes('Fire')
      const vent =
        (b.kind === 'Forge' || b.kind === 'Factory') && g.stock.wood > 1 && g.tasks[1] > 0
          ? furnace[b.kind]
          : undefined
      if (flame || vent) {
        const source = vent ?? { x: 0, y: 1, z: 2.18 }
        const x = b.x + Math.cos(yaw) * source.x + Math.sin(yaw) * source.z,
          z = b.z - Math.sin(yaw) * source.x + Math.cos(yaw) * source.z
        if (flame) sprite(x, y + 0.62, z, 1.5 + 0.25 * Math.sin(t * 6))
        for (let j = 0; j < 7; j++) {
          const dy = (t + j * 0.71) % 5
          put(smoke, x + 0.11 * dy * dy, y + source.y + dy, z, dy, 0.24 + dy * 0.16)
        }
      }
      if (!grid && day < 0.6 && g.crafts.includes('Fire') && b.kind !== 'Field' && index % 3 === 0)
        sprite(b.x + Math.sin(yaw) * 1.94, y + 1.15, b.z + Math.cos(yaw) * 1.94, 1.44 * (1 - day))
    }
    for (const b of s.civic.ruins) structure(b)
    for (const g of s.civic.societies) {
      const n = population(g),
        d = eye.distanceTo(p.set(g.x, terrain(g), g.z))
      const civ = s.age.polities[g.id]
      if (!civ) continue
      const kin = civ.kin
      if (kin) familyScenes(stage, g, kin)
      const marks = kin ? lifeScene(s, g, poseTick) : []
      const level = n ? capability(s, g) : 0
      const wardrobe = level >= 7 ? 3 : level >= 6 ? 2 : level >= 3 ? 1 : 0
      for (const mark of marks) {
        const child = mark.kind === 'Child'
        if (!child && mark.kind !== 'Undead' && mark.kind !== 'Spirit') continue
        const c = child
          ? kin?.children.find((q) => q.id === mark.id)
          : s.age.past.find((q) => q.id === mark.id)
        const mode = child ? form.living : mark.kind === 'Undead' ? form.undead : form.spirit
        const size = c ? stature(c) : child ? 0.65 : 1
        const grave = !child ? kin?.graves.find((q) => q.id === mark.grave) : undefined
        const lift =
          grave?.stage === 'Rising'
            ? -1.76 * size * (1 - mark.progress)
            : mode === form.spirit
              ? 0.31 + 0.09 * Math.sin(t * 1.78)
              : 0.026
        const a = kinPose(mark)
        if (grave?.stage === 'Rising') a.job = 'Rise'
        actor(
          'life' + mark.id,
          mark.id,
          c?.hair ?? mark.id % 4,
          wardrobe,
          color.set(g.color).lerp(cream, 0.39),
          size,
          a,
          g.id,
          lift,
          { member: mark.id, human: c, mode },
        )
      }
      if (!n) continue
      const port = civ.coast.at(-1)
      if (port && civ.fleet) put(ship, port.x, Math.sin(t * 1.8) * 0.07, port.z, 0.75, 1, 1, 1, g.id)
      const scout = civ.scouts[Math.floor(civ.index)]
      if (scout && dist(eye, scout) < 112) {
        const next = civ.scouts[Math.floor(civ.index) + 1] ?? g
        actor(
          'scout' + g.id,
          g.id,
          1,
          1,
          color.set(g.color).lerp(cream, 0.55),
          1,
          {
            ...scout,
            yaw: Math.atan2(next.x - scout.x, next.z - scout.z),
            moving: true,
            carrying: false,
            working: false,
            job: 'Scout',
          },
          g.id,
        )
      }
      for (const o of civ.colony) {
        structure({ ...o, kind: 'House', crop: 0, visits: 0, work: (o.work * costs.House[3]) / 100 }, g)
        if (d < 150) for (let i = 1; i < o.road.length; i++) path(o.road[i - 1], o.road[i], 0.92)
      }
      if (d > 430 && !civ.people.some((c) => c.gift?.body)) continue
      const grid = electrified(s, g)
      const net = d < 255 ? streets(g) : undefined
      if (net) {
        api.unreachable += net.blocked
        surface = level >= 7 ? asphalt : level >= 3 ? paving : 0xa68051
        for (const [i, [a, b]] of net.edges.entries()) {
          const length = dist(a, b)
          api.roadLength += length
          path(a, b, level >= 7 ? 1.87 : level >= 3 ? 1.43 : 0.79)
          if (!grid || d > 115) continue
          const yaw = Math.atan2(b.x - a.x, b.z - a.z)
          if (i % 4 === 0) {
            const x = a.x + Math.cos(yaw) * 1.04,
              z = a.z - Math.sin(yaw) * 1.04
            put(streetLight, x, terrain({ x, z }), z, yaw + Math.PI)
            if (day < 0.65)
              sprite(
                x - 0.48 * Math.cos(yaw),
                terrain(a) + 2.66,
                z + 0.48 * Math.sin(yaw),
                darkness.value * 2.34,
              )
          }
          if (i % 5 === 0)
            put(cable, (a.x + b.x) / 2, terrain(a) + 0.104, (a.z + b.z) / 2, yaw, 2, 1, 0.54)
        }
      }
      for (const [i, b] of g.plots.entries()) structure(b, g, i, net?.doors[i], grid, level)
      const count = Math.max(
        civ.people.length,
        Math.min(
          n - (kin?.children.length ?? 0),
          d < 43 ? Math.min(32, 5 + g.plots.length * 2) : d < 132 ? 12 : civ.people.length,
        ),
      )
      const occupied: Point[] = []
      for (let j = 0; j < count; j++) {
        const person = civ.people[j]
        let intent: Intent | undefined
        if (person) {
          const mark = marks.find((q) => q.id === person.id)
          const a = assignment(s, g, person, poseTick, mark)
          if (a.blocked) api.blocked++
          intent = a
        } else if (net) {
          // Unnamed walkers illustrate assigned labour cohorts only. Never present one as a named plan.
          const a = activity(g, net, j, t)
          if (a?.blocked) api.blocked++
          if (a)
            intent = {
              ...a,
              moving: !a.rest && !a.work,
              carrying: a.carry,
              working: a.work || a.rest,
              job: a.rest ? 'Rest' : a.job,
            }
        }
        if (!intent || (!person?.gift?.body && !map.habitable(intent.x, intent.z))) {
          api.blocked++
          continue
        }
        const here = intent
        if (
          !person &&
          (occupied.some((b) => dist(b, here) < 0.78) || g.plots.some((b) => dist(b, here) < 2.55))
        )
          continue
        occupied.push(here)
        const size = person ? stature(person) : j % 7 === 6 ? 0.76 : 0.98 + 0.05 * Math.sin(j)
        const r = level >= 7 ? 1.19 : level >= 3 ? 0.975 : 0.455
        const onRoad = net?.edges.some(([a, b]) => {
          const dx = b.x - a.x,
            dz = b.z - a.z
          const x = here.x - a.x,
            z = here.z - a.z
          if (x * x + z * z > 18) return false
          const u = clamp((x * dx + z * dz) / (dx * dx + dz * dz))
          return (x - dx * u) ** 2 + (z - dz * u) ** 2 < r * r
        })
        actor(
          person ? 'named' + person.id : 'cohort' + g.id + ':' + j,
          person?.id ?? j + g.id,
          person?.hair ?? (j + g.id) % 4,
          wardrobe,
          color.set(g.color).lerp(cream, 0.42 + 0.21 * Math.cos(j + g.id)),
          size,
          intent,
          g.id,
          person?.gift?.body
            ? Math.max(0, map.water(intent.x, intent.z) - terrain(intent)) +
                person.gift.body.lift +
                (onRoad ? 0.074 : 0.015)
            : onRoad
              ? 0.074
              : 0.015,
          person ? { member: person.id, human: person, mode: activeForm(person, s.tick) } : undefined,
        )
      }
    }
    const cast = (b: Monument, y: number, size: number, yaw: number) => {
      const far = !stage.visible(b.x, y + 1.18, b.z, 69, 5)
      const model = batch(
        'person-1-' + b.hair + (far ? '-distant' : ''),
        () => resident(b.hair, 1, 96, far),
        bodyMaterial,
        96,
      )
      if (model.count >= model.instanceMatrix.count) return
      const i = model.count
      put(model, b.x, y, b.z, yaw, size * b.width * (0.875 + 0.25 * b.shape), size, size, b.group)
      effigy(model.geometry, i, b)
      model.setColorAt(i, color.setHSL(b.cloth, 0.57, 0.51))
    }
    for (const b of s.age.realm.myth.monuments) sculpture(stage, b, cast)
    lost(stage, s.age.realm.myth)
    const active = scenes(s)
    for (const a of active) {
      if (a.kind === 'Construction') continue
      api.objects.set(a.key, new Vector3(a.x, terrain(a) + a.lift + 1, a.z))
      if (a.kind !== 'Launch') continue
      const y = terrain(a) + a.lift - 4.4
      put(relay, a.x, y, a.z)
      sprite(a.x, y, a.z, 3.5)
      for (let j = 1; j < 20; j++) {
        const v = j / 20
        put(
          smoke,
          a.x + v * Math.sin(j + t),
          y - v * Math.min(39, a.lift - 4),
          a.z + v * Math.cos(t + j),
          v,
          0.38 + v,
          1 + v,
          0.38 + v,
        )
      }
    }
    surface = 0x967558
    for (const link of s.civic.links) {
      const battle = s.age.pairs.find((v) => v.a === link.a && v.b === link.b)
      const left = s.civic.societies.find((g) => g.id === link.a)!,
        right = s.civic.societies.find((g) => g.id === link.b)!
      if (!left || !right || link.sea || !link.path.length) continue
      const retreat = battle?.status === 'Truce' && s.tick - battle.since < 600
      if (battle && (battle.war || retreat)) {
        const u = formation(
          link.path,
          battle.front ?? Math.floor(link.path.length / 2),
          s.tick - (battle.war || battle.since),
          retreat,
          s.civic.societies,
        )
        for (const side of [-1, 1]) {
          const g = side < 0 ? left : right
          const v = side < 0 ? u.a : u.b
          if (dist(v, eye) > 125) continue
          const yaw = v.yaw + (side > 0 ? Math.PI : 0),
            moving = u.progress > 0 && u.progress < 1
          const count = Math.min(14, Math.ceil(g.adults * 0.28))
          const uniform = capability(s, g) >= 6 ? 2 : 1
          for (let j = 0; j < count; j++) {
            const column = ((j % 5) - 0.5 * (Math.min(5, count) - 1)) * 0.89,
              row = Math.floor(j / 5) * 0.92
            const hit = u.stage === 'Engagement' && row === 0
            const x = v.x + Math.cos(yaw) * column - Math.sin(yaw) * row,
              z = v.z - Math.sin(yaw) * column - Math.cos(yaw) * row
            if (!map.habitable(x, z) || u.blocked.some((t) => Math.hypot(x - t.x, z - t.z) < 2.6))
              continue
            const y = map.height(x, z)
            actor(
              'guard' + g.id + ':' + j,
              j + side,
              (g.id + j) % 4,
              uniform,
              color.set(g.color),
              1,
              {
                x,
                z,
                yaw: yaw + (retreat ? Math.PI : 0),
                moving,
                carrying: false,
                working: !moving,
                job: hit ? 'Fight' : 'Guard',
              },
              g.id,
              0.044,
            )
            if (j === 0) {
              put(banner, x, y, z, yaw)
              banner.setColorAt(banner.count - 1, color.set(g.color))
            }
          }
        }
      }
      const line = [left, right].every(
        (g) =>
          s.age.polities[g.id]?.adopted.includes('Rail') &&
          g.plots.some((b) => b.kind === 'Station' && phase(b) === 7),
      )
      if (line || layer === 14 || (link.trades && link.path.some((p) => dist(p, eye) < 100))) {
        let previous: Point = left
        for (const q of link.path) {
          if (!line) path(previous, q, layer === 14 ? 2 : 0.85)
          else if (dist(q, eye) < 204) {
            const n = Math.ceil(dist(previous, q)),
              a = Math.atan2(q.x - previous.x, q.z - previous.z)
            for (let j = 0; j < n; j++) {
              const v = (j + 0.5) / n,
                x = previous.x + (q.x - previous.x) * v,
                z = previous.z + (q.z - previous.z) * v
              put(rail, x, map.height(x, z) + 0.08, z, a, 1, 1, dist(previous, q) / n)
            }
          }
          previous = q
        }
      }
    }
    for (const c of s.civic.cargo) {
      if (!c.path.length) continue
      const q = shipment(c, s.tick),
        { x, z, yaw } = q
      if (dist(q, eye) > 260) continue
      const y = c.air ? terrain(q) + 0.87 + q.lift : c.sea ? 0.09 : terrain(q)
      api.objects.set(freightId(c), new Vector3(x, y + 0.73, z))
      if (c.air) {
        put(aircraft, x, y, z, yaw, 1.05 + 0.55 * clamp(q.lift / 12))
        dummy.rotateX(-Math.cos(q.progress * Math.PI) * 0.17)
        dummy.updateMatrix()
        aircraft.setMatrixAt(aircraft.count - 1, dummy.matrix)
      } else if (c.sea) put(ship, x, y + 0.065 * Math.sin(t), z, yaw)
      else if (c.rail) put(train, x, y + 0.18, z, yaw)
      else {
        if (c.cart) put(cart, x, y, z, yaw)
        const dx = c.cart ? 1.84 : 0,
          px = x + Math.sin(yaw) * dx,
          pz = z + Math.cos(yaw) * dx
        const travel = q.progress > 0.04 && q.progress < 0.96
        actor(
          freightId(c),
          c.from,
          1,
          1,
          cream,
          1,
          { x: px, z: pz, yaw, moving: travel, carrying: !c.cart, working: !travel, job: 'Supply' },
          c.from,
          0.074,
        )
      }
    }
    for (const [key, b] of batches) {
      b.visible = b.count > 0
      if (!b.visible) {
        // Retire obsolete construction stages after a grace period to avoid
        // rebuilding at LOD boundaries. Shared materials remain in the scene.
        if (frame % 90 === 0 && b.userData.usedAt !== undefined && frame - b.userData.usedAt > 360) {
          scene.remove(b)
          b.geometry.dispose()
          b.dispose()
          batches.delete(key)
        }
        continue
      }
      if (b.material === bodyMaterial || b.material === spectre) {
        for (const name of channels) {
          const a = b.geometry.getAttribute(name)
          if ('clearUpdateRanges' in a) {
            a.clearUpdateRanges()
            a.addUpdateRange(0, b.count * 4)
          }
          a.needsUpdate = true
        }
      }
      b.instanceMatrix.clearUpdateRanges()
      b.instanceMatrix.addUpdateRange(0, b.count * 16)
      b.instanceMatrix.needsUpdate = true
      b.boundingSphere = null
      if (b.instanceColor) {
        b.instanceColor.clearUpdateRanges()
        b.instanceColor.addUpdateRange(0, b.count * 3)
        b.instanceColor.needsUpdate = true
      }
    }
  }
  return api
}
