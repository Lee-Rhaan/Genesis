import type { State } from '../sim/model'
import type { Slot } from '../storage'
import { complete, dateAt, population } from '../sim/society'
import { lookup } from '../sim/age'
import { digest } from '../sim/deep'
import { capability, families } from '../sim/urban'
import { head, header } from './panels'
import { block, entry } from './inspector'
import { btn, line } from './html'

export const related = (a: State, b: State) =>
  a.seed === b.seed &&
  !!b.config &&
  Object.entries(a.config).every(([k, v]) => v === b.config[k as keyof State['config']])
export function lab(s: State, slots: Slot[], active?: State) {
  return (
    head('Timeline lab') +
    block(
      'Experiment',
      dateAt(s.tick / 10),
      'Save a starting point, change conditions with Powers, then compare both worlds. Load a branch to try a different path.',
    ) +
    '<div class="row">' +
    btn('fork', 'Branch now', 'GitBranch', 'primary') +
    btn('Intervene', 'Powers', 'Sparkles') +
    '</div>' +
    header('Compare with this world') +
    (active ? entry('difference', 'Selected reference', dateAt(active.tick / 10)) : '') +
    (slots
      .map((slot, i) =>
        related(s, slot.state) && slot.key !== 'Active journey'
          ? entry(
              'difference:' + i,
              slot.key,
              dateAt(slot.state.tick / 10) + ' · ' + slot.state.interventions + ' interventions',
            )
          : '',
      )
      .join('') || '<p>No matching snapshots.</p>') +
    btn('load', 'Load a save', 'FolderOpen')
  )
}
export function comparison(before: State, s: State) {
  const a = digest(before),
    b = digest(s)
  const groups = [...s.civic.societies].sort((g, h) => population(h) - population(g))
  return (
    head('World comparison') +
    block(
      'Reference  →  Current',
      dateAt(a.tick / 10) + ' → ' + dateAt(b.tick / 10),
      before.interventions + ' → ' + s.interventions + ' interventions',
    ) +
    btn('compareView', 'Alternate this view', 'ScanEye', 'primary') +
    '<div class="versus">' +
    (['people', 'towns', 'structures', 'skills', 'conflicts', 'alliances', 'space', 'lines'] as const)
      .map((k, i) =>
        line(
          ['People', 'Towns', 'Plots', 'Adoptions', 'Wars', 'Alliances', 'Launches', 'Lineages'][i],
          a[k] + ' → ' + b[k],
        ),
      )
      .join('') +
    '</div>' +
    header('Local changes') +
    groups
      .map((g) => {
        const old = lookup(before, g.id)
        const match = old && old.name === g.name && old.since === g.since ? old : undefined
        const decline = s.age.polities[g.id]?.ledger?.entries.find(
          (e) => e.tick > a.tick && e.kind === 'decline',
        )
        const built = g.plots.filter(complete).length
        const from = match ? population(match) + ' → ' : ''
        const wake =
          (match ? match.plots.filter(complete).length + ' → ' : '') +
          built +
          ' structures · ' +
          families[capability(s, g)]
        return (
          entry('compareTown:' + g.id, g.name + '  ·  ' + from + population(g) + ' people', wake) +
          (decline
            ? entry('cause:' + g.id + ':' + decline.id, decline.title, 'Review recorded decline', 'loss')
            : '')
        )
      })
      .join('') +
    before.civic.societies
      .filter((g) => population(g) && (!lookup(s, g.id) || !population(lookup(s, g.id)!)))
      .map((g) => line(g.name, 'No active population'))
      .join('')
  )
}
