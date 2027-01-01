import { spawnSync } from 'node:child_process'
import { isAbsolute } from 'node:path'
import { readFileSync as read, writeFileSync as write, existsSync as exists, statSync } from 'node:fs'
const labels =
  'Contract|Loop|Research|Regression|Intelligence|Individuals|Personality|Families|Legacy|Undead|Health|Editor|Abilities|Magic|Orders|Academies|Belief|Divinity|Bloodlines|Afterlife|Artefacts|Justice|Culture|Politics|War|Commerce|Architecture|Monuments|Wildlife|Marine|Technology|Space|Creator|Possession|Experiments|Journal|Director|Graphics|Interface|Continuity|Performance|Integration|Visuals|Organisation|Release|Delivery'.split(
    '|',
  )
const registry = 'implementation/ascension-requirements.json'
const statuses = [
  'Not started',
  'In progress',
  'Implemented, unverified',
  'Verified',
  'Requires physical-device validation',
  'Blocked with a specific technical reason',
]
const parts = ['ascension', 'myth', 'lives', 'visuals']
  .flatMap((file) =>
    read('implementation/' + file + '.txt', 'utf8')
      .trim()
      .split('\n'),
  )
  .sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10))
const records = []
const modules = [
  'scripts/ascension.mjs',
  'sim/world',
  'docs/ASCENSION_REQUIREMENTS.md',
  'storage',
  'sim/minds',
  'sim/age',
  'sim/lives',
  'sim/lives',
  'sim/lives',
  'sim/lives',
  'sim/lives',
  'ui/ascension',
  'sim/ascension',
  'sim/myth',
  'sim/myth',
  'sim/myth',
  'sim/myth',
  'ui/myth',
  'sim/ascension',
  'sim/lives',
  'sim/myth',
  'sim/frontiers',
  'view/village',
  'sim/development',
  'sim/frontiers',
  'sim/trade',
  'view/architecture',
  'sim/myth',
  'sim/behavior',
  'view/oceanLife',
  'sim/development',
  'sim/lunar',
  'sim/powers',
  'main',
  'ui/ascension',
  'ui/ascension',
  'presentation/activity',
  'view/village',
  'main',
  'sim/deep',
  'benchmark',
  'tests',
  'public/ascension',
  'AGENTS.md',
  '.github/workflows',
  'docs/ASCENSION_VALIDATION.md',
]
for (const row of parts) {
  const [key, ...items] = row.split('|'),
    n = +key,
    sub = labels[n - 1],
    mod = modules[n - 1],
    game = n > 3 && n < 42,
    physical = (game && ![12, 35, 36, 39, 40, 41].includes(n)) || n === 43 || n === 42
  for (const [i, feature] of items.entries()) {
    const id = 'A' + key + '-' + String(i + 1).padStart(3, '0'),
      subject = sub + ' / ' + feature
    records.push({
      id,
      section: n,
      subsystem: sub,
      feature,
      experience: game
        ? 'Experience ' + subject + ' in a playable world and understand its consequences.'
        : 'Demonstrate ' + subject + ' using the actual project.',
      dependencies: game ? ['A04-001', 'A04-002', ...(n === 13 && i ? ['A13-001'] : [])] : [],
      modules: [
        mod.includes('.') || ['tests', 'public/ascension', '.github/workflows'].includes(mod)
          ? mod
          : 'src/' + mod + '.ts',
      ],
      simulation: game
        ? 'Exercise ' + feature + ' against authoritative state including failed preconditions.'
        : 'Verify ' + subject + ' against project evidence.',
      physical: physical
        ? 'Show ' + feature + ' in context at the appropriate scale.'
        : 'Validate the delivered output.',
      animation: physical
        ? 'Capture the activity or transition for ' + feature + ' where motion applies.'
        : 'Check interaction when applicable.',
      interface: game
        ? 'Reach and inspect ' + feature + ' with touch.'
        : 'Provide reproducible evidence.',
      persistence: game
        ? 'Round-trip applicable state without losing ' + feature + ' or affected identities.'
        : 'Retain reproducible artifacts.',
      tests: [],
      visual: [],
      implementation: [],
      status: statuses[0],
      remaining: 'Implement or audit inherited behaviour and verify ' + subject + '.',
      needsCapture: physical || [12, 35, 36, 39].includes(n),
    })
  }
}
if (process.argv.includes('--init') && !exists(registry))
  write(registry, JSON.stringify(records, null, 1) + '\n')
const arr = JSON.parse(read(registry, 'utf8')),
  problems = []
const isMedia = (path) => {
  if (!file(path) || !path.startsWith('public/ascension/media/') || statSync(path).size < 2048)
    return false
  const bytes = read(path)
  if (path.endsWith('.jpg'))
    return bytes[0] === 255 && bytes[1] === 216 && bytes.at(-2) === 255 && bytes.at(-1) === 217
  if (path.endsWith('.png')) return bytes.toString('hex', 0, 8) === '89504e470d0a1a0a'
  if (path.endsWith('.webp')) return bytes.toString('ascii', 8, 12) === 'WEBP'
  if (path.endsWith('.webm')) return bytes.toString('hex', 0, 4) === '1a45dfa3'
  return (
    path.endsWith('.mp4') &&
    bytes.toString('ascii', 4, 8) === 'ftyp' &&
    bytes.includes('mdat') &&
    bytes.includes('moov')
  )
}
const file = (path) =>
  typeof path === 'string' &&
  !path.includes('..') &&
  !path.startsWith('/') &&
  exists(path) &&
  statSync(path).isFile() &&
  statSync(path).size > 0
const check = (ref) => {
  const [path, token] = ref.split('#')
  return file(path) && token && read(path, 'utf8').includes(token)
}
if (arr.length !== records.length || new Set(arr.map((x) => x.id)).size !== records.length)
  problems.push('Registry size or duplicate ID')
const counts = (a) => [a.length, ...statuses.map((s) => a.filter((x) => x.status === s).length)]
for (const [i, r] of arr.entries()) {
  const t = records[i]
  if (
    !t ||
    t.id !== r.id ||
    t.feature !== r.feature ||
    t.section !== r.section ||
    t.subsystem !== r.subsystem ||
    !['experience', 'simulation', 'physical', 'animation', 'interface', 'persistence'].every(
      (k) => typeof r[k] === 'string' && r[k].trim(),
    ) ||
    !['dependencies', 'tests', 'implementation', 'modules', 'visual'].every((k) =>
      Array.isArray(r[k]),
    ) ||
    !r.modules.length ||
    !r.modules.every(file) ||
    !r.implementation.every(check) ||
    !r.tests.every((x) => /^(tests|scripts)\//.test(x) && check(x)) ||
    !r.visual.every(isMedia) ||
    t.needsCapture !== r.needsCapture ||
    !statuses.includes(r.status) ||
    !Object.keys(t).every((k) => k in r) ||
    !r.dependencies.every((k) => k !== r.id && arr.some((t) => t.id === k))
  )
    problems.push(r.id + ' invalid record')
  if (r.status !== 'Verified') {
    if (!r.remaining) problems.push(r.id + ' missing remainder')
    continue
  }
  if (
    !r.implementation.length ||
    !r.implementation.every(check) ||
    !r.tests.length ||
    !r.tests.every((x) => /^(tests|scripts)\//.test(x) && check(x)) ||
    (r.needsCapture && !r.visual.length) ||
    !r.visual.every(isMedia) ||
    r.remaining
  )
    problems.push(r.id + ' missing source symbol, test, capture or unresolved work')
}
const [total, not, progress, unverified, verified, device, blocked] = counts(arr)
const lines = [
  '# Ascension status',
  '',
  total +
    ' requirements · ' +
    verified +
    ' verified · ' +
    (total - verified) +
    ' outstanding · ' +
    (unverified + device) +
    ' implemented awaiting verification · ' +
    blocked +
    ' blocked · ' +
    progress +
    ' in progress · ' +
    not +
    ' not started',
  '',
  'Subsystem | Total | Not started | In progress | Unverified | Verified | Device | Blocked',
  '---|---:|---:|---:|---:|---:|---:|---:',
]
for (const sub of labels)
  lines.push([sub, ...counts(arr.filter((x) => x.subsystem === sub))].join(' | '))
const pending = arr
  .filter((r) => r.status !== 'Verified')
  .map(
    (r) =>
      '- ' + r.id + ' · ' + r.subsystem + ' / ' + r.feature + ' — ' + r.status + ' · ' + r.remaining,
  )
if (process.argv.includes('--write')) {
  write('docs/ASCENSION_STATUS.md', lines.join('\n') + '\n')
  write(
    'docs/ASCENSION_REMAINING.md',
    [
      '# Open Ascension requirements',
      '',
      'Follow the next action in ASCENSION_VALIDATION.md. This list includes inherited capabilities awaiting revalidation.',
      '',
      ...pending,
    ].join('\n') + '\n',
  )
}
console.log(lines.join('\n'))
// A reviewed record is necessary but insufficient for release. Do not run
// heavy suites for an already failing gate, and propagate all failures.
if (process.argv.includes('--verify') && !problems.length && !pending.length) {
  // Reuse the running Node and npm executables. Never search PATH for a second npm.
  const cli = process.env.npm_execpath
  if (!cli || !isAbsolute(cli)) throw new Error('Run the gate via npm run ascension:verify')
  for (const args of [
    ['run', 'check'],
    ['run', 'lint'],
    ['test'],
    ['run', 'build'],
    ['run', 'smoke'],
    ['run', 'ascension:review'],
  ]) {
    const result = spawnSync(process.execPath, [cli, ...args], { stdio: 'inherit' })
    if (result.status !== 0) {
      problems.push('Failed release check npm ' + args.join(' '))
      break
    }
  }
}
if (!process.argv.includes('--verify')) console.log(pending.join('\n'))
if (problems.length) console.error(problems)
if (problems.length || (process.argv.includes('--verify') && pending.length)) {
  console.error('Gate open work:', pending.length, 'Invalid evidence:', problems.length)
  process.exitCode = 1
}
