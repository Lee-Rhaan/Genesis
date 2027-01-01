import { InstancedMesh, Object3D, PlaneGeometry, type Scene, ShaderMaterial } from 'three'
import type { Island } from '../world/island'
import type { Creature } from './animal'
// Soft occlusion at the feet, including on devices without directional shadows.
export class Contact {
  transform = new Object3D()
  mesh = new InstancedMesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 v; void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;void main(){gl_FragColor=vec4(.043,.052,.044,.67*(1.-smoothstep(.03,.96,dot(v,v))));}`,
    }),
    512,
  )
  constructor(scene: Scene) {
    this.mesh.frustumCulled = false
    this.mesh.count = 0
    scene.add(this.mesh)
  }
  reset() {
    this.mesh.count = 0
  }
  shadow(map: Island, x: number, z: number, size: number, lift = 0) {
    if (this.mesh.count >= 512) return
    const o = this.transform
    o.position.set(x, map.height(x, z) + 0.055 + lift, z)
    o.rotation.set(
      -Math.PI / 2 - Math.atan(map.height(x, z + 0.5) - map.height(x, z - 0.5)),
      0,
      0,
      'YXZ',
    )
    o.rotateY(-Math.atan(map.height(x + 0.5, z) - map.height(x - 0.5, z)))
    o.scale.set(size, size, 1)
    o.updateMatrix()
    this.mesh.setMatrixAt(this.mesh.count++, o.matrix)
    this.mesh.instanceMatrix.needsUpdate = true
  }
  add(map: Island, a: Creature) {
    const { x, z } = a.mesh.position
    if (this.mesh.count >= 512) return
    const o = this.transform
    o.position.set(x, map.height(x, z) + 0.054, z)
    const heading = a.mesh.rotation.y,
      dx = Math.cos(heading) * 0.4,
      dz = Math.sin(heading) * 0.4
    o.rotation.set(-Math.PI / 2 + a.mesh.rotation.x, heading, 0, 'YXZ')
    o.rotateY(-Math.atan2(map.height(x + dx, z - dz) - map.height(x - dx, z + dz), 0.8))
    const s = a.mesh.scale.x
    o.scale.set(0.74 * s, 1.34 * s, 1)
    o.updateMatrix()
    this.mesh.setMatrixAt(this.mesh.count++, o.matrix)
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
