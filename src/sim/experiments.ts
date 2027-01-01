import { clamp, Random } from '../world/math'
import type { Polity } from './age'
import { note } from './continuity'
import type { State } from './model'
import { complete, costs, has, news, type Society } from './society'

// Game-scale properties, not engineering measurements. The first value is
// warehouse capacity. Production below that level is reserved for normal work.
const materials = {
  wood: { capacity: 86, hard: 0.46, tension: 0.76, seal: 0.52 },
  stone: { capacity: 80, hard: 0.85, tension: 0.13, seal: 0.72 },
  fibre: { capacity: 64, hard: 0.14, tension: 0.97, seal: 0.29 },
  ore: { capacity: 60, hard: 0.94, tension: 0.65, seal: 0.57 },
}
type Material = keyof typeof materials
const processes = {
  Workshop: { wood: 'Laminated timber', stone: 'Ground stone', fibre: 'Braided fibre', ore: '' },
  Forge: { wood: '', stone: 'Fired stone', fibre: '', ore: 'Tempered iron' },
  Factory: {
    wood: 'Pressed timber',
    stone: 'Pressed stone',
    fibre: 'Pressed fibre',
    ore: 'Rolled steel',
  },
}
type Site = keyof typeof processes
const needs = {
  Tools: { target: 0.67, part: 'cutters', hard: 0.78, tension: 0.22, seal: 0 },
  Scaffolding: { target: 0.62, part: 'braces', hard: 0.28, tension: 0.64, seal: 0.08 },
  Irrigation: { target: 0.6, part: 'water gates', hard: 0.18, tension: 0.23, seal: 0.59 },
}
type Purpose = keyof typeof needs
type Recipe = { material: Material; site: Site; purpose: Purpose; name: string; quality: number }
export type Prototype = Recipe & { adopted: number; batches: number; output: number }
export interface Experiment {
  designs: Prototype[]
  seed: number
  trials: number
  credit: number
  last: Recipe & { target: number; tick: number; outcome: string; reason: string }
}

const materialList = Object.keys(materials) as Material[]
const sites = Object.keys(processes) as Site[]

export function validExperiment(x: Experiment): boolean {
  const integer = (v: number) => Number.isSafeInteger(v) && v >= 0
  const ratio = (v: number) => Number.isFinite(v) && v >= 0 && v <= 1
  const text = (v: string) => typeof v === 'string' && v.length < 256 && !/[<>]/.test(v)
  const recipe = (r: Recipe) =>
    !!r &&
    Object.hasOwn(needs, r.purpose) &&
    materialList.includes(r.material) &&
    sites.includes(r.site) &&
    !!processes[r.site][r.material] &&
    r.name === processes[r.site][r.material] + ' ' + needs[r.purpose].part &&
    ratio(r.quality)
  return (
    !!x &&
    integer(x.seed) &&
    x.seed <= 0xffffffff &&
    integer(x.trials) &&
    x.trials > 0 &&
    ratio(x.credit) &&
    recipe(x.last) &&
    x.last.target === needs[x.last.purpose].target &&
    integer(x.last.tick) &&
    text(x.last.outcome) &&
    text(x.last.reason) &&
    Array.isArray(x.designs) &&
    x.designs.length <= Math.min(x.trials, 3) &&
    x.designs.every(
      (d) =>
        recipe(d) &&
        d.quality >= needs[d.purpose].target &&
        integer(d.adopted) &&
        d.adopted <= x.last.tick &&
        integer(d.batches) &&
        d.batches > 0 &&
        Number.isFinite(d.output) &&
        d.output > 0 &&
        d.output <= d.batches * 5,
    ) &&
    new Set(x.designs.map((d) => d.purpose)).size === x.designs.length
  )
}

// One locally funded batch at most per economic update. Don’t spend scarce
// stock on speculation or add a recipe to the society's adopted technologies.
export function experiment(s: State, g: Society, p: Polity, years: number) {
  const stock = g.stock,
    workers = g.tasks[1]
  if (!workers || !p.people.length || g.route.length || !g.crafts.includes('Toolmaking')) return
  const prior = p.experiment
  if (prior) {
    prior.credit = Math.min(1, prior.credit + years * workers * 0.57)
    if (prior.credit < 1) return
  }
  const available = materialList.filter((m) => (m === 'ore' ? p.ore : stock[m]) >= materials[m].capacity)
  if (!available.length) return
  const open = sites.filter((site) => {
    if (site === 'Forge' && !p.adopted.includes('Smelting')) return false
    if (site === 'Factory' && (!p.adopted.includes('Steam') || p.power < 4000)) return false
    return has(g, site)
  })
  if (!open.length) return
  const field =
    g.tasks[3] && g.water > 0.1 && g.crafts.includes('Irrigation')
      ? g.plots.find((b) => b.kind === 'Field' && complete(b) && b.crop <= 12)
      : undefined
  const project = g.tasks[2] ? g.plots.find((b) => costs[b.kind][3] - b.work >= 6) : undefined
  const demand: Record<Purpose, number> = {
    Tools: clamp((6 - stock.tools) / 3),
    Scaffolding: project ? clamp(0.4 + g.tasks[2] / 50 + g.pressure * 0.2) : 0,
    Irrigation: field ? clamp(0.37 + 0.44 * (1 - g.water) + 0.12 * p.price) : 0,
  }
  const team = p.people.reduce((a, b) => (a.skill + 0.32 * a.vision > b.skill + 0.32 * b.vision ? a : b))
  const r = new Random(prior?.seed ?? (s.seed ^ Math.imul(g.id, 0x9e3779b9)) >>> 0)
  const choices: { recipe: Recipe; score: number }[] = []
  for (const purpose of Object.keys(needs) as Purpose[]) {
    if (demand[purpose] <= 0) continue
    const want = needs[purpose]
    const previous = prior?.designs.find((d) => d.purpose === purpose)
    for (const site of open)
      for (const material of available) {
        const process = processes[site][material]
        if (!process) continue
        const m = materials[material]
        const fit = m.hard * want.hard + m.tension * want.tension + m.seal * want.seal
        const benefit = site === 'Factory' ? 0.12 : site === 'Forge' ? 0.085 : 0.035
        const name = process + ' ' + want.part
        // A tested process retains its measured performance after succession.
        // Skip trials whose best possible result cannot improve a design.
        const quality =
          previous?.name === name ? previous.quality : clamp(0.81 * fit + benefit + team.skill * 0.14)
        if (
          previous?.name !== name &&
          quality + 0.13 < Math.max(want.target, (previous?.quality ?? 0) + 0.035)
        )
          continue
        choices.push({
          recipe: { purpose, site, material, name, quality },
          score: demand[purpose] * (quality + team.vision * r.next() * 0.17),
        })
      }
  }
  if (!choices.length) return
  const { recipe } = choices.sort((a, b) => b.score - a.score)[0]
  const { material, site, purpose, name } = recipe
  const target = needs[purpose].target
  const existing = prior?.designs.find((d) => d.purpose === purpose)
  const reuse = existing?.name === name
  if (material === 'ore') p.ore--
  else stock[material]--
  if (!reuse) {
    recipe.quality = clamp(recipe.quality + r.range(-0.13, 0.13))
    const reason =
      team.name +
      ' · ' +
      site +
      ' · 1 ' +
      material +
      ' from full stores · ' +
      (purpose === 'Tools'
        ? stock.tools.toFixed(1) + ' tools in stock'
        : purpose === 'Scaffolding'
          ? project!.kind + ' under construction'
          : Math.round(g.water * 100) + '% water access')
    const passed = recipe.quality >= target
    const adopt = passed && (!existing || recipe.quality > existing.quality + 0.035)
    const outcome = adopt ? 'Adopted' : passed ? 'Kept existing design' : 'Below specification'
    const last = { ...recipe, target, tick: s.tick, reason, outcome }
    p.experiment = {
      designs: prior?.designs ?? [],
      seed: r.state,
      credit: 0,
      trials: (prior?.trials ?? 0) + 1,
      last,
    }
    if (!adopt) return
    const design = { ...recipe, adopted: s.tick, batches: 0, output: 0 }
    if (existing) p.experiment.designs.splice(p.experiment.designs.indexOf(existing), 1, design)
    else p.experiment.designs.push(design)
    news(s, g, 'technology', name + ' adopted', reason, recipe.quality)
    note(
      s,
      g,
      'adoption',
      name + ' adopted',
      reason,
      purpose + ' · ' + Math.round(100 * recipe.quality) + '% trial score',
      s.serial,
    )
  }
  const x = p.experiment!
  x.credit = 0
  x.seed = r.state
  const active = x.designs.find((d) => d.purpose === purpose)!
  const amount = active.quality * (purpose === 'Irrigation' ? 1.6 : purpose === 'Scaffolding' ? 4 : 0.63)
  if (purpose === 'Irrigation') field!.crop += amount
  else if (purpose === 'Scaffolding') project!.work += amount
  else stock.tools += amount
  active.batches++
  active.output += amount
}
