import { readFileSync, writeFileSync } from 'node:fs'
import { build } from 'vite'
const dir = 'dist/portable'
await build({ mode: 'portable', build: { outDir: dir, assetsInlineLimit: 100000 } })
const read = (p) => readFileSync(p, 'utf8')
const asset = (p) => read(dir + '/' + p.split('/').slice(-2).join('/'))
let html = read(dir + '/index.html')
const js = asset(html.match(/<script [^>]*src="(.*?)"/)[1])
html = html
  .replace(/<script .*?<\/script>/, '')
  .replace(
    /<link rel="stylesheet"[^>]*href="([^"]+)".*?>/,
    (_, url) => '<style>' + asset(url) + '</style>',
  )
  .replace(/<link rel="manifest".*?>/, '')
  .replace(
    '</body>',
    () => '<script type="module">' + js.replaceAll('</script', '<\\/script') + '</script></body>',
  )
html = html.replaceAll(
  './mark.svg',
  'data:image/svg+xml;base64,' + readFileSync('public/mark.svg').toString('base64'),
)
writeFileSync(
  'dist/Genesis.html',
  html + '\n<!--\n' + read('public/third-party.txt').replaceAll('--', '- -') + '\n-->',
)
