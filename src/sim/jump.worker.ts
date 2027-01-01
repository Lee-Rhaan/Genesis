import { sampleFrame } from '../presentation/replay'
import { block, reached, type Journey } from './deep'
import type { State } from './model'
import { World } from './world'
export interface Update {
  tick: number
  elapsed: number
  state?: State
  done: boolean
  frame?: boolean
  save?: boolean
}
self.onmessage = ({ data }: { data: { state: State; job: Journey } }) => {
  const start = performance.now()
  const w = new World(data.state.seed, data.state)
  let last = start,
    save = start,
    sample = -1
  function run() {
    const until = performance.now() + 24
    let frame = false
    while (!reached(w.s, data.job) && performance.now() < until) {
      block(w, data.job.target)
      if (data.job.visual) {
        const n = sampleFrame(data.job.before.tick, data.job.target, w.s.tick)
        if (n > sample) {
          sample = n
          frame = true
          break
        }
      }
    }
    const now = performance.now(),
      done = reached(w.s, data.job)
    if (done || frame || now - last >= 160) {
      const update: Update = { tick: w.s.tick, elapsed: now - start, done }
      update.frame = frame
      if (frame) update.state = w.s
      if (done || now - save >= 3500) {
        update.save = true
        update.state = w.s
        save = now
      }
      postMessage(update)
      last = now
    }
    if (!done && frame) self.onmessage = () => run()
    else if (!done) setTimeout(run, 0)
  }
  run()
}
