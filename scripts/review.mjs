// Optional evidence only. Run manually after the visual scenarios and lifecycle tests.
import { mkdirSync, copyFileSync, writeFileSync } from 'node:fs'
const out = 'public/review/'
mkdirSync(out, { recursive: true })
const rows = [
  [
    'Maesh, Year 1001',
    'The same Selene save, camera and daylight. Its 233 residents already had an operational grid. The old format has no building dates, so migration infers the housing family from existing facilities.',
    [
      ['before/city', 'Phase 2 · Original save'],
      ['city', 'Phase 3 · Migrated save'],
      ['before/night', 'Phase 2 · Dusk'],
      ['night', 'Phase 3 · Dusk'],
      ['before/profile', 'Original profile'],
      ['profile', 'City inspector · Seven tabs'],
    ],
  ],
  [
    'A new history',
    'Fresh Dawn of Intelligence, seed 7421. Fixed cameras, daylight for comparison. These are samples of autonomous development. Later growth levels off in this run.',
    [
      ['year1', 'Maesh · Year 1'],
      ['year5', 'Year 5 · Courtyards'],
      ['year13', 'Year 13'],
      ['year50', 'Year 50'],
      ['year1001', 'Year 1001 · Maesh'],
      ['east-year1001', 'Year 1001 · Kaaru'],
      ['lights', 'Maesh at night'],
      ['industry', 'A different world · Seed 52'],
    ],
  ],
  [
    'On the ground',
    'The first pair samples the same cohort animation at different poses. Below it, a controlled test varies invested work at one temple site. Each state uses the game’s construction renderer.',
    [
      ['people0', 'Worker animation · First pose'],
      ['people2', 'Later pose'],
      ['build-1', 'Delivered supplies'],
      ['build-3', 'Frame and scaffolding'],
      ['build-5', 'Enclosure'],
      ['build-7', 'Temple in service'],
    ],
  ],
  [
    'On the move',
    'Real dispatches sampled at selected route positions. The rail test supplies a second station on a real, eligible corridor. It demonstrates freight rendering under controlled conditions.',
    [
      ['cart2', 'Cart on a trade path'],
      ['ship1', 'Coastal cargo'],
      ['rail1', 'Rail freight · Controlled dispatch'],
      ['flight1', 'Air cargo · Climbing'],
      ['flight2', 'Air cargo · In flight'],
      ['launch2', 'Relay commissioning · Launch visualisation'],
    ],
  ],
  [
    'At the front',
    'A live engagement from the long run, followed by the archive of a later save. Route reconstruction uses a stored path, approximate formations and present-day terrain.',
    [
      ['watch', 'Watching the front'],
      ['engage1', 'Engagement'],
      ['archive', 'Recorded conflicts'],
      ['replay', 'Route reconstruction'],
    ],
  ],
  [
    'Time travel',
    'Worker previews and comparison use actual simulation snapshots. Time-lapse skips intermediate turns. Comparison shows both states at the same daylight.',
    [
      ['time', 'Advancement controls'],
      ['lapse', 'Worker preview'],
      ['compare', 'Read-only comparison'],
      ['science', 'Inspecting the technology behind a skyline'],
    ],
  ],
]
const html = rows
  .map(([title, note, photos], i) => {
    const figures = photos
      .map(([key, label]) => {
        const file = key.replace('/', '-') + '.jpg'
        copyFileSync('qa/v3/' + (key.includes('/') ? key : 'after/' + key) + '.jpg', out + file)
        return (
          '<figure><a href="' +
          file +
          '"><img loading="lazy" width="960" height="440" alt="' +
          label +
          '" src="' +
          file +
          '"></a><figcaption>' +
          label +
          '</figcaption></figure>'
        )
      })
      .join('')
    return (
      '<section id="s' +
      i +
      '"><h2>' +
      title +
      '</h2><p>' +
      note +
      '</p><div>' +
      figures +
      '</div></section>'
    )
  })
  .join('')
writeFileSync(
  out + 'index.html',
  `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Genesis · Visual field notes</title><link rel="icon" href="../mark.svg">
<style>
*{box-sizing:border-box}body{color:#f0faf8;background:#0b151f;font:16px/1.55 system-ui;margin:auto;padding:1rem;max-width:1240px}header,section{padding:1.6em 0;border-bottom:1px solid #344448}h1,h2{margin:.25em 0;line-height:1.2}h1{font-size:clamp(32px,6vw,56px)}b,a{color:#83f5cc}b{font-size:13px;letter-spacing:.16em}p{color:#b5cbd6;max-width:72ch}div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,370px),1fr));gap:1em}figure{margin:0;background:#132331;border-radius:14px;overflow:hidden}img{width:100%;display:block;height:auto}figcaption{padding:10px 14px;font-weight:600}nav{display:flex;gap:6px;overflow-x:auto}nav a{padding:12px;background:#142a35;white-space:nowrap;border-radius:9px;text-decoration:none}a:focus-visible{outline:3px solid orange}
</style></head><body><header><b>GENESIS　 /　 PHASE III</b><h1>Visual field notes</h1>
<p>Captured in the game with Chromium and WebGL 2 software rendering. Tap any image for the original frame. Controlled tests are labelled below.</p>
<p><a href="workers.mp4">Watch workers in Year 5</a> · <a download href="progression.csv">Download the five-seed results</a></p>
<p>The 4.5-second clip plays 45 consecutive simulation ticks at game speed. Frames were rendered offline. The CSV contains release measurements. The development captures predate final tuning.</p>
<nav>${['Compare', 'Settlements', 'Construction', 'Freight', 'Conflict', 'Time'].map((x, i) => '<a href="#s' + i + '">' + x + '</a>').join('')}</nav></header><main>${html}</main></body></html>`,
)
