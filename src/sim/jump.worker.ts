import { block, reached, type Journey } from './deep'
import type { State } from './model'
import { World } from './world'
export interface Update {
  tick: number
  elapsed: number
  state?: State
  done: boolean
}
self.onmessage = ({ data }: { data: { state: State; job: Journey } }) => {
  const start = performance.now()
  const w = new World(data.state.seed, data.state)
  let last = start,
    save = start
  function run() {
    const until = performance.now() + 24
    while (!reached(w.s, data.job) && performance.now() < until) block(w, data.job.target)
    const now = performance.now(),
      done = reached(w.s, data.job)
    if (done || now - last >= 160) {
      const update: Update = { tick: w.s.tick, elapsed: now - start, done }
      if (done || now - save >= 3500) {
        update.state = w.s
        save = now
      }
      postMessage(update)
      last = now
    }
    if (!done) setTimeout(run, 0)
  }
  run()
}
