import { storage, type Slot } from './storage'
import type { State } from './sim/model'
import { type Checkpoint, due, resolution } from './sim/passage'
import { type Journey, journey, digest } from './sim/deep'
import { YEAR } from './sim/age'
import type { Settings } from './view/quality'
import JumpWorker from './sim/jump.worker?worker&inline'
import type { Update } from './sim/jump.worker'
import { btn, escapeHTML, line } from './ui/html'
import { dateAt } from './sim/society'

export async function claim() {
  if (!navigator.locks) return false
  return new Promise<boolean>((resolve, reject) => {
    navigator.locks
      .request('genesis-worlds-writer', { ifAvailable: true }, async (lock) => {
        if (!lock) {
          resolve(false)
          return
        }
        resolve(true)
        await new Promise<void>((release) =>
          window.addEventListener('pagehide', (e) => {
            if (!e.persisted) release()
          }),
        )
      })
      .catch(reject)
  })
}
export function checkpoint(
  s: State,
  q: Settings,
  speed: number,
  wall = Date.now(),
  pending?: Journey,
): Checkpoint {
  return {
    tick: s.tick,
    speed,
    wall,
    pending,
    cap: q.awayLimit,
    ask: q.askAway,
    rate: q.awayMode === 'Pause' ? 0 : q.awayMode === 'Separate speed' ? q.awaySpeed : speed,
  }
}
export async function protect(slot: Slot) {
  const raw = slot.state
  if (Number(raw?.version) < 5 && !slot.key.startsWith('Original ')) {
    await storage(
      'protect',
      'Original ' + slot.key + ' · v' + raw.version + ' · ' + raw.seed + ' · ' + raw.tick,
      raw,
    )
  }
}
export function returnJob(s: State, clock: Checkpoint) {
  if (clock.pending) return clock.pending
  const missing = due(clock, Date.now(), s.tick)
  if (!missing) return
  if (
    clock.ask &&
    missing > YEAR &&
    !confirm(
      'Advance ' + (missing / YEAR).toFixed(2) + ' years? ' + resolution(missing) + ' Cancel to skip.',
    )
  )
    return
  return journey(s, missing, 'While you were away')
}
export function compare(s: State, job: Journey, ms: number, start = job.before.tick) {
  const before = job.before,
    after = digest(s)
  const keys = [
    'people',
    'societies',
    'towns',
    'structures',
    'animals',
    'lines',
    'skills',
    'conflicts',
    'alliances',
    'space',
  ] as const
  const labels = [
    'People',
    'Societies',
    'Settled groups',
    'Plots',
    'Land animals',
    'Living lineages',
    'Adoptions',
    'Wars started',
    'Alliances formed',
    'Satellites launched',
  ]
  return (
    '<div class="summary"><small>' +
    escapeHTML(job.kind) +
    '</small><b>' +
    dateAt(after.tick / 10) +
    '</b>' +
    ((after.tick - before.tick) / 1800).toFixed(2) +
    ' days · ' +
    (((after.tick - start) * 100) / Math.max(1, ms)).toFixed(1) +
    '× effective</div>' +
    '<p>' +
    resolution(job.target - before.tick) +
    '</p>' +
    keys.map((k, i) => line(labels[i], before[k] + ' → ' + after[k])).join('') +
    s.events
      .filter((e) => e.id > before.serial && (e.groups || e.category === 'evolution'))
      .slice(0, 5)
      .map((e) => btn('event:' + e.id, escapeHTML(e.text), 'History'))
      .join('') +
    btn('History', 'Historical atlas', 'History')
  )
}
// A separate worker mutates only a clone. Each durable cursor and its target are one IDB write.
export async function travel(
  s: State,
  job: Journey,
  q: Settings,
  speed: number,
  box: HTMLElement,
  fork: boolean,
  show?: (frame: State) => void,
) {
  if (s.tick === job.before.tick && job.kind !== 'While you were away') {
    await storage('put', 'Before jump', s)
    if (fork) {
      const slots = await storage('list')
      const free = [1, 2, 3, 4, 5].map((i) => 'Branch ' + i).find((k) => !slots.some((v) => v.key === k))
      if (!free) throw Error('Five branches in use. Export and delete one before forking.')
      await storage('put', free, s)
    }
  }
  if (job.kind === 'While you were away' && s.tick === job.before.tick)
    await storage('put', 'Before catch-up', s)
  const save = (state: State) =>
    storage('put', 'Active journey', state, checkpoint(state, q, speed, Date.now(), job))
  await save(s)
  return new Promise<{ state: State; elapsed: number; cancelled: boolean }>((resolve, reject) => {
    const worker =
      import.meta.env.MODE === 'portable'
        ? new JumpWorker()
        : new Worker(new URL('./sim/jump.worker.ts', import.meta.url), { type: 'module' })
    let writes = Promise.resolve(),
      done = false
    box.innerHTML =
      '<small>' +
      escapeHTML(job.kind) +
      '</small><p id="advance">Preparing simulation</p><progress max="1" value="0"></progress><p>' +
      resolution(job.target - job.before.tick) +
      '</p><button type="button">Cancel advancement</button>'
    const failure = (error: unknown) => {
      worker.terminate()
      reject(error)
    }
    const finish = (state: State, elapsed: number, cancelled: boolean) => {
      if (done) return
      done = true
      worker.terminate()
      writes.then(() => resolve({ state, elapsed, cancelled })).catch(failure)
    }
    box.querySelector('button')!.onclick = () => finish(s, 0, true)
    worker.onerror = (e) => failure(Error(e.message))
    worker.onmessage = ({ data: m }: MessageEvent<Update>) => {
      const f = (m.tick - job.before.tick) / (job.target - job.before.tick)
      box.querySelector('progress')!.value = f
      box.querySelector('#advance')!.textContent =
        dateAt(m.tick / 10) +
        ' · ' +
        (f * 100).toFixed(2) +
        '% · ' +
        (((m.tick - s.tick) * 100) / Math.max(1, m.elapsed)).toFixed(1) +
        '×'
      if (done) return
      const snapshot = m.state
      if (snapshot && m.frame) {
        try {
          show?.(snapshot)
        } catch (e) {
          failure(e)
          return
        }
        // Back pressure limits the number of full snapshots awaiting the render thread.
        if (!m.done)
          setTimeout(() => {
            if (!done) worker.postMessage(null)
          }, 360)
      }
      if (snapshot && m.done) finish(snapshot, m.elapsed, false)
      else if (snapshot && m.save)
        writes = writes
          .then(async () => {
            await save(snapshot)
          })
          .catch(failure)
    }
    worker.postMessage({ state: s, job })
  })
}
