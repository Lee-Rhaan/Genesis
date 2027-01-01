// Exercise the actual gate against damaged copies. Never rewrite the working registry.
import { strict as assert } from 'node:assert'
import { mkdtempSync, readFileSync, symlinkSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { spawnSync } from 'node:child_process'
const source = resolve('scripts/ascension.mjs')
const original = JSON.parse(readFileSync('implementation/ascension-requirements.json', 'utf8'))
const dir = mkdtempSync(join(tmpdir(), 'genesis-register-'))
try {
  for (const name of [
    'src',
    'scripts',
    'tests',
    'docs',
    'public',
    'AGENTS.md',
    'README.md',
    '.github',
    'package.json',
    'index.html',
    'vite.config.ts',
    'package-lock.json',
  ])
    symlinkSync(resolve(name), join(dir, name))
  mkdirSync(join(dir, 'implementation'))
  for (const key of ['ascension', 'lives', 'visuals', 'myth'])
    symlinkSync(resolve('implementation/' + key + '.txt'), join(dir, 'implementation', key + '.txt'))
  const check = (a, expected) => {
    writeFileSync(join(dir, 'implementation/ascension-requirements.json'), JSON.stringify(a))
    const r = spawnSync(process.execPath, [source, '--verify'], { cwd: dir, encoding: 'utf8' })
    if (r.error) throw r.error
    assert.equal(r.status, 1, r.stderr)
    assert.match(r.stderr + r.stdout.slice(-300), expected)
  }
  const lines = original.filter((x) => x.status !== 'Verified').length
  // Complete registries run integration checks directly in the project.
  if (lines) {
    check(original, new RegExp('Gate open work: ' + lines + ' Invalid evidence: 0'))
    const report = spawnSync(process.execPath, [source], {
      cwd: dir,
      encoding: 'utf8',
      maxBuffer: 8_000_000,
    })
    assert.equal(report.status, 0, report.stderr)
    for (const item of original.filter((r) => r.status !== 'Verified'))
      assert.ok(report.stdout.includes(item.id + ' · ' + item.subsystem + ' / ' + item.feature))
    assert.ok(
      report.stdout.includes(
        original.length +
          ' requirements · ' +
          (original.length - lines) +
          ' verified · ' +
          lines +
          ' outstanding',
      ),
    )
  }
  const broken = structuredClone(original)
  const verified = broken.filter((r) => r.status === 'Verified' && r.needsCapture)
  assert.ok(verified.length >= 4)
  verified[0].implementation = ['src/main.ts#not-a-source-symbol-in-genesis']
  verified[1].tests = ['tests/nonexistent.test.ts#fake']
  verified[2].visual = ['public/ascension/media/nonexistent.jpg']
  verified[3].visual = []
  check(broken, /Invalid evidence: [4-9]/)
  check(original.slice(1), /Registry size or duplicate ID/)
  console.log(
    'Checked status totals, every missing name, gate rejection, bad source, bad test, missing evidence and removed ID',
  )
} finally {
  rmSync(dir, { recursive: true, force: true })
}
