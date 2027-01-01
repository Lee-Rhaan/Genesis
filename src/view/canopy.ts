import { CanvasTexture, DoubleSide, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import { Random } from '../world/math'
// Distant tree cards retain branch silhouettes at a cost of two triangles per crown.
export function canopy(name: string, seed: number) {
  const r = new Random(seed),
    pine = name === 'pine',
    flat = name === 'acacia'
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  function branch(x: number, y: number, u: number, v: number, w: number) {
    ctx.lineWidth = w
    ctx.strokeStyle = '#533c29'
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(u, v)
    ctx.stroke()
  }
  branch(128, 256, 127, 48, pine ? 8 : 12)
  const parts = pine ? 24 : 17
  for (let i = 0; i < parts; i++) {
    const k = i / parts,
      side = i % 2 ? 1 : -1
    const x = 128 + side * (pine ? (1 - k) * 72 : r.range(5, 92) * (1 - 0.66 * k)),
      y = pine ? 211 - 192 * k : flat ? 132 - 51 * k : 167 - 128 * k
    branch(128, pine ? y - 23 : 209, x, y, 6 - 4 * k)
    const hue = pine ? r.range(137, 159) : flat ? r.range(62, 82) : r.range(80, 117)
    for (let j = 0; j < 230; j++) {
      const a = r.next() * 6.28,
        d = r.next() ** 0.64
      const xx = x + d * Math.cos(a) * (pine ? 32 : 42),
        yy = y + d * Math.sin(a) * (pine ? 19 : flat ? 22 : 40)
      const light = (pine ? 18 : 23) + k * 14 + r.range(-6, 7) - (yy - y) * 0.24
      ctx.fillStyle = 'hsl(' + hue + ', ' + (pine ? 37 : 51) + '%, ' + light + '%)'
      ctx.beginPath()
      ctx.arc(xx, yy, r.range(1.4, 6.2), 0, 6.29)
      ctx.fill()
    }
  }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  const mat = new MeshLambertMaterial({ map: tex, alphaTest: 0.42, side: DoubleSide })
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      '#include <beginnormal_vertex>',
      '#include <beginnormal_vertex>\nobjectNormal=vec3(0.,1.,0.);',
    )
  }
  const h = pine ? 9 : 8
  return { g: new PlaneGeometry(pine ? 5 : 8, h).translate(0, h * 0.5, 0), mat }
}
