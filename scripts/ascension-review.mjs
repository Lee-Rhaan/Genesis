// Decode the shipped media in Chromium. Filename and signature checks alone
// cannot show whether a mobile browser will be able to play a recording.
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { preview } from 'vite'
const url = 'http://127.0.0.1:4198/Genesis/ascension/'
const server = await preview({ preview: { host: '127.0.0.1', port: 4198, strictPort: true } })
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/chromium' })
try {
  const page = await browser.newPage({
    viewport: { width: 915, height: 412 },
    hasTouch: true,
    isMobile: true,
  })
  const remote = []
  page.on('request', (r) => {
    if (!r.url().startsWith(url)) remote.push(r.url())
  })
  await page.goto(url)
  // Make sure the preview is tappable on a cold load, even before a lazy
  // image is decoded. Forcing eager loading first can conceal zero-size links.
  await page.getByRole('link', { name: 'Create', exact: true }).tap()
  const previewLink = page.locator('figure a').first()
  const rect = await previewLink.boundingBox()
  assert.ok(rect && rect.height >= 44 && rect.width >= 44)
  const src = await previewLink.getAttribute('href')
  await previewLink.tap()
  await page.waitForURL(url + src)
  await page.locator('img').evaluate((img) => img.decode())
  await page.goBack()
  const record = await page.evaluate(async () => {
    const images = Array.from(document.images)
    for (const img of images) {
      img.loading = 'eager'
      await img.decode()
      if (!img.naturalWidth) throw Error(img.alt)
    }
    const durations = []
    for (const v of document.querySelectorAll('video')) {
      v.muted = true
      await v.play()
      await new Promise((res, rej) => {
        const id = setTimeout(() => rej(Error('Video stalled ' + v.src)), 15000)
        v.requestVideoFrameCallback(() => {
          clearTimeout(id)
          res()
        })
      })
      v.pause()
      durations.push(v.duration)
    }
    return { images: images.length, durations }
  })
  assert(record.images >= 60)
  assert.equal(record.durations.length, 4)
  assert(record.durations.every((d) => d >= 3))
  for (const [width, height] of [
    [800, 360],
    [915, 412],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    const scroll = await page.evaluate(() => document.body.scrollWidth)
    assert(scroll <= width)
  }
  await page.getByRole('link', { name: 'Legacy' }).tap()
  assert(page.url().endsWith('#Legacy'))
  assert.deepEqual(remote, [])
  console.log('Self-contained review decoded', record)
} finally {
  await browser.close()
  server.httpServer.close()
}
