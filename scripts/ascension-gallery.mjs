// Keep the review independent of the main game. Publish only genuine captures.
// Run after the browser suite and clip encoding. Missing clips fail the build
// of the evidence page without preventing a playable development build.
import { existsSync, writeFileSync, readFileSync } from 'node:fs'
const base = 'public/ascension/'
const groups = [
  [
    'Witness',
    'Follow a life',
    'These clips use successive world ticks and the game renderer. Playback is 10 frames per second. It does not measure the phone or browser frame rate.',
    [
      [
        'sequence.mp4',
        'A winged courier',
        'Selene · 40 samples, every two simulation ticks. The preset starts in flight.',
      ],
      [
        'procession.mp4',
        'A household says goodbye',
        'After an observer ended a life. The camera follows a mourner every 13 ticks.',
      ],
      [
        'eclipse.mp4',
        'A disturbed grave',
        'A manual supernatural intervention. Forty samples at 17 ticks per frame.',
      ],
      [
        'duel.mp4',
        'Amiri and Lorora',
        'The same disputed trail across 30 steps. Shows a short engagement, not an entire campaign.',
      ],
    ],
  ],
  [
    'Create',
    'Shape a life',
    'Touch controls in the built application. Selene, seed 7421. Choose the Giant experiment and edit Lurain.',
    [
      ['home', 'A new beginning', 'Home · 915 × 412'],
      ['lab', 'Experiment Lab', 'A preset sets starting conditions. The world decides what follows.'],
      ['design', 'Change the design', 'World settings for The Giant.'],
      ['giant', 'Meet Lurain', 'An adult already carrying Gigantism.'],
      ['editor', 'Identity', 'The live editor displays the resident selected in the world.'],
      ['zoom', 'Turn and zoom', 'The same profile after a drag and one zoom step.'],
      ['gifts', 'Add Flight and Immortality', 'In the draft. Press Apply to send it to the worker.'],
      ['toolbox', 'Creator toolbox', 'The selected resident and their gifts.'],
      ['flight', 'Take off', 'Flight invoked from the toolbox.'],
      ['guide', 'Take control', 'Third-person steering with flight and release.'],
      ['family', 'Look up the family', 'Known relatives and social ties only.'],
      ['divine', 'Leave a sign', 'The observer creates a luminous sign above the settlement.'],
      ['accounts', 'Ask the witnesses', 'Recorded observations and the interpretations they prompted.'],
      [
        'encounter',
        'A visitor from Neris',
        'Controlled Ancient Visitor preset at tick 200. A visiting craft and a device, with local witness reactions.',
      ],
    ],
  ],
  [
    'Observe',
    'An optional goal',
    'The Immortal in Experiment Lab. Lurain receives an initial gift. A one-year head start runs the world model.',
    [
      [
        'target',
        'Record one year',
        'The observation measures survival. It has no effect on the outcome.',
      ],
      [
        'ordinary',
        'Lurain at work',
        'A resident of ordinary size with Immortality. Lurain has taken on a building assignment.',
      ],
      ['journal', 'The first year', 'The Discovery Journal links the completed goal to its subject.'],
    ],
  ],
  [
    'Gather',
    'Why did Tirial fly?',
    'A controlled start grants Flight to Tirial alone. The running simulation worker chose the journey to the south-east grove. No takeoff command was issued. These are four separate live packets from the same trip.',
    [
      ['job-fly', 'Chosen flight', 'Tick 81 · No cargo on departure.'],
      [
        'job-collect',
        'Back on the ground',
        'Tick 120 · Tirial reaches the planned destination and starts gathering.',
      ],
      ['job-carry', 'Carrying food', 'Tick 213 · 1.25 units collected from the grove and in transit.'],
      [
        'job-next',
        'Another assignment',
        'Tick 360 · 1.25 units deposited. Cargo is empty on the next trip.',
      ],
    ],
  ],
  [
    'Vows',
    'A ritual in Vaaru',
    'Controlled starting condition with Fire, Joinery and Ritual already known. Luraul and Ruaen chose to form a household after six encounters. The bows and gestures follow the recorded ceremony clock.',
    [
      ['wedding0', 'Luraul bows', 'Tick 1,881 · Luraul, age 37.'],
      ['wedding1', 'Ruaen replies', 'Tick 1,977 · Ruaen, age 28.'],
      ['wedding2', 'An exchange', 'Tick 2,136 · Both partners reach forward.'],
      ['wedding3', 'Celebration', 'Tick 2,316 · The ceremony ends at tick 2,400.'],
    ],
  ],
  [
    'Care',
    'A healing witnessed',
    'A controlled case gives Tirial the fictional condition Dusk haze and Lurain a healing gift. At tick 60 Lurain chooses to help. The change from 42% to full health happens at activation. Later frames show the short visual effect.',
    [
      ['treatment0', 'The response', 'Tick 65 · The recorded patient is Tirial.'],
      ['treatment1', 'Connection', 'Tick 91 · The ribbon follows the actual participants.'],
      ['treatment2', 'After the change', 'Tick 128 · The effect follows their movement.'],
      [
        'treatment3',
        'Fading',
        'Tick 172 · Foliage obscures one participant. The activation expires at tick 200.',
      ],
    ],
  ],
  [
    'Legacy',
    'A family in Shairi',
    'A separate Magical Bloodline run. A partnership and a birth precede a manual death. The return was triggered from the grave. No fabricated wedding or automatic resurrection.',
    [
      ['marriage', 'Household gathering', 'Two adult residents establish a partnership at tick 2,100.'],
      ['parenting', 'Welcome Piraai', 'The household and child 19 at tick 2,700.'],
      ['funeral', 'Procession', 'Following a death in the household.'],
      ['burial', 'At the grave', 'Mourners on the hillside.'],
      ['grave', 'A remembered life', 'The memorial retains the name, family and cause of death.'],
      ['spirit', 'After burial', 'Spirits are enabled for this experiment.'],
      ['rising', 'The grave stirs', 'An observer chose Disturb grave.'],
      ['undead', 'A returned resident', 'A fictional return with a link to the original person.'],
    ],
  ],
  [
    'Belief',
    'An independent history',
    'A separate 7421 run with magic enabled and supply set to 2. No belief or order was assigned. Some close views use a development camera to frame the recorded action.',
    [
      ['Study', 'Practice at the riverside', 'A resident reading under the trees.'],
      ['Ritual', 'Working in company', 'A ritual during a period of active study.'],
      ['studies', 'Student records', 'Individual disciplines and mastery.'],
      ['orders', 'Circles', 'Visible orders and their aims, subject to disclosure rules.'],
      ['faiths', 'Local interpretations', 'Independent communities with their recorded followers.'],
      ['prayers', 'An open request', 'The outcome remains undecided until a response.'],
      [
        'academy',
        'A teaching site',
        'Study uses an existing building. The architectural identity is still weak.',
      ],
      ['Build', 'A funded site', 'Work on a collective project.'],
      ['Sculpting', 'A portrait takes shape', 'Scaffolding surrounds the unfinished monument.'],
      ['Statue', 'Unveiling', 'The same site after completion.'],
      ['monuments', 'An identified subject', 'The settlement record links to its monument.'],
    ],
  ],
  [
    'Cities',
    'One thousand years',
    'Dawn of Intelligence, seed 7421. The same geographic focus and daytime camera at four checkpoints. The settlement grows quickly and changes relatively little after Year 50.',
    [
      ['progress5', 'Maesh · Year 5', '15 represented buildings in this frame.'],
      ['progress13', 'Year 13', '45 represented buildings.'],
      ['progress50', 'Year 50', '98 represented buildings.'],
      [
        'progress1001',
        'Year 1001',
        '100 represented buildings. The population did not stay at its peak.',
      ],
      ['skyline', 'Across the valley', 'A second viewpoint over several developed districts.'],
      ['lights', 'Night networks', 'Illuminated neighbourhoods around Maesh.'],
      ['society', 'A civic profile', 'Population and infrastructure on the surviving settlement.'],
      [
        'temple',
        'Material delivery',
        'Supplies at an early stage. No completed temple is claimed from this frame.',
      ],
      ['engage', 'Disputed territory', 'Opposing formations at a recorded front.'],
      ['rail', 'A train in town', 'Freight during loading, with actual cargo.'],
      ['ship', 'At the coast', 'A sail vessel loading tools. Its route passes close to a cliff.'],
      ['air', 'The terminal', 'An aircraft loading food. This still cannot establish a full trip.'],
      ['reef', 'Below the surface', 'A marine population in dive view.'],
    ],
  ],
  [
    'Ia',
    'Beyond the shore',
    'Surface, orbital and outpost views from simulation saves. Ia is an aggregate settlement with a diagram and orbital marker.',
    [
      ['launch', 'Polar survey', 'A recorded mission at the launch pad.'],
      ['departure', 'In transit', 'The destination and outbound journey.'],
      ['occupied', 'Above the moon', 'A populated habitat in orbit view.'],
      ['council', 'Polar outpost', 'Resource and population records in the space inspector.'],
    ],
  ],
  [
    'Earlier',
    'Before Ascension',
    'Rebirth captures retained for comparison. The settlement views use the same seed and camera. Generation and development can diverge between revisions.',
    [
      ['old-home', 'Rebirth · home', 'Previous version.'],
      ['old-progress1001', 'Rebirth · Year 1001', 'Same regional focus as the Ascension Maesh series.'],
      ['old-lights', 'Rebirth · night', 'Matched night view.'],
      ['old-engage', 'Rebirth · encounter', 'Earlier camera and force representation.'],
    ],
  ],
  [
    'Screen',
    'Touch review',
    'Chromium software WebGL2. The viewport sizes emulate touch layouts. They do not test the S26 Ultra hardware.',
    [
      ...[
        [800, 360],
        [900, 420],
        [915, 412],
        [960, 440],
        [1024, 480],
        [390, 844],
      ].flatMap(([w, h]) => [
        ['edit' + w, 'Editor · ' + w + ' × ' + h, 'Body controls and apply target.'],
        ['dock' + w, 'World · ' + w + ' × ' + h, 'Returning to the observer controls.'],
      ]),
    ],
  ],
]
const times = [
  ['jump', 'Set a destination'],
  ['lapse', 'Intermediate states'],
  ['difference', 'What changed'],
  ['compare', 'Two moments'],
]
if (times.every(([id]) => existsSync(base + 'media/' + id + '.jpg')))
  groups.push([
    'Time',
    'Before and after',
    'An earlier export, upgraded in isolated browser storage and exercised through the time controls.',
    times,
  ])
function render([id, title, caption = '']) {
  const clip = id.endsWith('.mp4'),
    file = 'media/' + id + (clip ? '' : '.jpg')
  if (!existsSync(base + file)) throw Error('Missing reviewed capture ' + file)
  const media = clip
    ? '<video preload="none" controls playsinline poster="media/' +
      {
        'duel.mp4': 'engage',
        'eclipse.mp4': 'rising',
        'procession.mp4': 'funeral',
        'sequence.mp4': 'flight',
      }[id] +
      '.jpg" src="' +
      file +
      '"></video>'
    : '<a href="' + file + '"><img loading="lazy" alt="' + title + '" src="' + file + '"></a>'
  return (
    '<figure>' +
    media +
    '<figcaption><b>' +
    title +
    '</b><span>' +
    caption +
    '</span></figcaption></figure>'
  )
}
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Genesis · Ascension field notes</title><style>
*{box-sizing:border-box}html{scroll-padding-top:72px;background:#0b111c;color:#f5f6fc;font:16px/1.5 system-ui}
body{margin:0}header,nav,main{padding-inline:max(5vw,env(safe-area-inset-left));max-width:1380px;margin:auto}header{padding-top:38px}small,a{color:#8ee9cc}h1,h2{font-weight:500;line-height:1.07;letter-spacing:-.045em;margin:12px 0}h1{font-size:clamp(36px,6vw,78px)}h2{font-size:clamp(27px,3vw,45px)}p,span{color:#b9c7dc;max-width:68ch}small{letter-spacing:.23em}nav{position:sticky;top:0;background:#0b111cf7;overflow:auto;white-space:nowrap;display:flex;gap:12px;border-bottom:1px solid #24303f;padding-block:4px}nav a{padding:11px 6px;text-decoration:none}a:hover{color:#fff}section{margin:44px auto 72px}article{display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(min(100%,370px),1fr))}figure{margin:0;background:#141e2e;border-radius:15px;overflow:hidden}figure a{display:block}figure img{aspect-ratio:24/11}img,video{display:block;width:100%;object-fit:contain;max-height:75vh;background:#080e17}figcaption{padding:14px 17px 20px}span{display:block;font-size:14px;margin-top:4px}b{font-weight:600}
</style><header><small>GENESIS &nbsp; / &nbsp; FIELD NOTES 05</small><h1>Lives on Selene</h1><p>Ascension development build · Four sequences and real game captures. Tap an image to inspect the full frame. Video timing follows recorded ticks. All evidence is separate from the game download.</p></header><nav>${groups.map(([id]) => '<a href="#' + id + '">' + id + '</a>').join('')}</nav><main>${groups.map(([id, title, description, entries], i) => '<section id="' + id + '"><small>' + String(i + 1).padStart(2, '0') + ' / ' + id.toUpperCase() + '</small><h2>' + title + '</h2><p>' + description + '</p><article>' + entries.map(render).join('') + '</article></section>').join('')}</main></html>`
writeFileSync(base + 'index.html', html)
console.log(
  groups.reduce((n, [, , , items]) => n + items.length, 0),
  'frames and sequences',
)
