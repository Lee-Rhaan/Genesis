// Manual release evidence. Use genuine captures from scripts/rebirth, motion and lifecycle.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
const out = 'public/rebirth/'
mkdirSync(out, { recursive: true })
const read = (name) => readFileSync('qa/v4/final/' + name, 'utf8')
const lines = (name) =>
  read(name)
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
const data = {
  year: 'Display years start at 1. Continuity counts elapsed years from tick 123.',
  times:
    'Wall time on shared Linux CPUs in milliseconds. Ages times accumulate per seed including validation and snapshots.',
  learning: JSON.parse(read('learning.json')),
  trajectories: lines('ages.jsonl'),
  continuity: lines('continuity.jsonl'),
  detailed: lines('history.log'),
  imports: lines('migrations.log'),
}
writeFileSync(out + 'observations.json', JSON.stringify(data))
for (const name of ['worker', 'growth']) copyFileSync('qa/v4/' + name + '.mp4', out + name + '.mp4')
function figure(asset, title) {
  const old = asset.startsWith('old-')
  const file = asset + '.jpg'
  copyFileSync(
    old
      ? asset === 'old-published'
        ? 'qa/v4/before/published.jpg'
        : 'public/review/' + file.slice(4)
      : 'qa/v4/after/' + file,
    out + file,
  )
  return (
    '<figure><a href="' +
    file +
    '"><img loading="lazy" src="' +
    file +
    '" alt="' +
    title +
    '"></a><figcaption>' +
    title +
    '</figcaption></figure>'
  )
}
const rows = [
  [
    'First contact with Selene',
    [
      ['old-published', 'Phase 3 · Start screen'],
      ['home', 'Rebirth · Live globe and world selection'],
      ['orbit', 'Orbit · Dawn of Intelligence, six founder societies'],
      ['early', 'Maesh · The first construction sites, tick 760'],
    ],
  ],
  [
    'A day at work',
    [
      ['watch', 'Follow Lurain as supplies return to camp'],
      ['agent3', 'Neron · Carry supplies to the unfinished hut'],
      ['learn', 'Lurain · Recorded returns, practice and replanning'],
      ['council', 'Council · A housing proposal and real workers'],
      ['search', 'Search by occupation, person or place'],
      ['ui', 'Civilisation profile · Open the council or continuity ledger'],
    ],
  ],
  [
    'One valley over a millennium',
    [5, 13, 50, 1001].flatMap((y) => [
      ['old-year' + y, 'Phase 3 · Year ' + y.toLocaleString('en-US')],
      ['progress' + y, 'Rebirth · Year ' + y.toLocaleString('en-US')],
    ]),
  ],
  [
    'Reading a city',
    [
      ['skyline', 'Year 1,001 · Maesh and Kaaru share the valley'],
      ['lights', 'Same district at night · Powered windows'],
      ['temple', 'Year 4 · Supplies for a temple at Maesh'],
      ['prototype', 'An unsuccessful materials trial and a retained design'],
      ['ledger', 'Highest evidenced capability, present capacity and retained knowledge'],
      ['decline', 'Damage recorded in the ledger of the affected society'],
    ],
  ],
  [
    'Journeys and encounters',
    [
      ['ship', 'Loading food for Shairi on the coast of Amiri'],
      ['rail', 'Train loading tools on the Shairi to Vaaru route'],
      ['air7421', 'A food shipment prepares to leave Vaaru by air'],
      ['engage', 'Amiri and Lorora · A disputed site during an engagement'],
      ['surveyor', 'Kaaru · The launch of a robotic probe'],
      ['space', 'Ia · Survey samples returned by telemetry'],
      ['reef14', 'A seabed view under the second region'],
      ['lineage', 'Veilskate · Inherited thermal trait and reef cover'],
    ],
  ],
  [
    'Watching a story',
    [
      ['film', 'Director · Establishing view of Maesh'],
      ['film2', 'Director · Lurain demonstrates selective picking'],
      ['politics', 'The named officeholders in Maesh’s republic'],
      ['jump', 'Time controls on a migrated version 4 world'],
      ['lapse', 'Worker snapshots during advancement'],
      ['compare', 'The actual reference state in the daylight viewer'],
      ['difference', 'A comparison of saved populations and physical development'],
    ],
  ],
]
const intro = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Genesis · Rebirth field notes</title><link rel="icon" href="data:,">
<style>
*{box-sizing:border-box}body{margin:auto;max-width:1200px;padding:4vw;background:#091218;color:#ecf4f6;font:16px/1.6 system-ui,sans-serif}
header{border-bottom:1px solid #31434c;padding-bottom:2rem}small,a{color:#8af5cf}small{letter-spacing:.18em}
h1{font-size:clamp(38px,7vw,80px);line-height:1;letter-spacing:-.05em;margin:.4em 0}
h2{letter-spacing:-.035em;font-weight:600;margin:2em 0 .65em}p{max-width:72ch;color:#b9cbd1}
section{display:grid;grid-template-columns:1fr 1fr;gap:16px}figure{margin:0;min-width:0;background:#112028;border-radius:13px;overflow:hidden}
img,video{display:block;width:100%;aspect-ratio:2.18;object-fit:contain;background:#050b0e}figcaption{padding:.8rem 1rem;font-size:.89rem}
a{display:inline-block}figure a{display:block}a:hover{color:white}
@media(max-width:670px){section{grid-template-columns:1fr}body{padding:24px 12px}} </style>
<header><small>GENESIS / REBIRTH IV</small><h1>Life in the valley</h1>
<p>Follow one worker, then watch the streets change across generations. These captures come from the running WebGL game on Selene, seed 7421. Open a still to inspect the original frame.</p>
<a href="../">Open Genesis</a> &nbsp; <a href="observations.json" download>Download measured histories</a></header>
<h2>Two speeds of observation</h2>
<section><figure><video controls playsinline preload="none" poster="worker.jpg" src="worker.mp4"></video><figcaption>Miraon walks to Field 6. One simulation tick per frame, assembled at 10 fps.</figcaption></figure>
<figure><video controls playsinline preload="none" poster="progress13.jpg" src="growth.mp4"></video><figcaption>Years 1 through 30. One actual state per year, sampled in afternoon light and played at four years per second.</figcaption></figure></section>
<p>Chromium with SwiftShader on Linux rendered both sequences offline. Playback rates say nothing about device performance. The city run uses fixed daylight, a fixed camera and independent worker decisions.</p>`
copyFileSync('qa/v4/after/worker.jpg', out + 'worker.jpg')
const compare =
  '<p>Both versions use a matching camera over Maesh, Selene 7421, 15:00 inspection lighting. Each simulation makes its own decisions, so buildings and population differ. The skyline changes rapidly at first and little after Year 50. These are separate runs, not a rewind.</p>'
writeFileSync(
  out + 'index.html',
  intro +
    rows
      .map(
        ([name, items], i) =>
          '<h2>' +
          name +
          '</h2>' +
          (i === 2 ? compare : '') +
          '<section>' +
          items.map(([a, b]) => figure(a, b)).join('') +
          '</section>',
      )
      .join('') +
    '<p>These are observations of the simulation. A still of a loading vehicle only shows that part of the trip. The inspector panels show bounded worker memories. Background advancement and historical time use sampled cohorts. There is no claim of complete historical reconstruction.</p></html>',
)
