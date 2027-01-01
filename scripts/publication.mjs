import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'

// Exercise a branch build, delayed takeover, and a missing cached module without contacting Pages.
export async function checkPublication(browser) {
  const page = await browser.newPage()
  const raw = readFileSync('index.html', 'utf8')
  const built = readFileSync('dist/index.html', 'utf8')
  let probes = 0
  try {
    await page.route('**/*', async (route) => {
      const kind = route.request().resourceType()
      if (kind === 'fetch') probes++
      if (kind === 'fetch' || kind === 'document')
        return route.fulfill({ contentType: 'text/html', body: probes < 2 ? raw : built })
      return route.abort()
    })
    await page.goto('https://test-genesis.github.io/Genesis/')
    await page.getByText(/Genesis is updating/).waitFor()
    await page.waitForURL('**/Genesis/?refresh=*', { timeout: 20000 })
    assert.equal(probes, 2)
    await page.getByText(/Could not load the game files/).waitFor({ timeout: 5000 })
    assert(await page.getByRole('link', { name: 'Retry' }).isVisible())
    console.log('Delayed Pages deployment and missing module recovery passed')
  } finally {
    await page.close()
  }
}
