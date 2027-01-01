import {
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  MeshDepthMaterial,
  MeshLambertMaterial,
  RGBADepthPacking,
} from 'three'
import { type Ring, Shape } from './shape'

// +Z is forward. Positions are in metres in the bind pose.
// Segment IDs are assigned during the loft, never inferred from vertex position.
// This lets hems cross the thigh, and fingers and a tool meet at the same wrist.
export const hip = 0.88,
  knee = 0.48,
  ankle = 0.08,
  shoulder = 1.365,
  elbow = 1.066,
  palm = 0.79
export const channels = ['legs', 'arms', 'spine', 'figure', 'gestureAngles'] as const
export function resident(v: number, age: number, capacity: number, far = false) {
  const s = new Shape()
  const parts: number[] = []
  function loft(bone: number, c: number, points: Ring[], n = 8, dye = 0) {
    s.sweep(points, c, far ? 4 : n)
    const faces = far ? 4 : n
    for (const ring of points) {
      const pigment = ring[5] ?? c
      // Keep complexion independent of hairstyle, garment dye or clan.
      const group =
        pigment === skin ? 1 : pigment === hair ? 2 : pigment === 0x302331 ? 3 : pigment === trim ? 4 : 0
      for (let j = 0; j < faces; j++)
        parts.push(
          bone,
          dye,
          group,
          bone === 3 && pigment === hair && v === 2 && ring[1] < 1.5 && ring[2] > 0 ? 1 : 0,
        )
    }
  }
  const skin = [0xf1bb8b, 0xba7753, 0xe39967, 0x9a5b43][v]
  const hair = [0x43232a, 0x241e25, 0x552e23, 0x27212a][v]
  const boot = age < 2 ? 0x4b3026 : 0x2b2d38
  const coat = [0xe3b47e, 0xe5d3ae, 0x47677e, 0xebe7de][age]
  const trousers = [0x713e30, 0x554249, 0x3f4755, 0x274262][age]
  const trim = age === 3 ? 0xdab575 : 0xf6d187
  const dye = age === 2 ? 0.36 : 0.72
  const broad = v === 2 ? 1.08 : v === 0 ? 0.94 : 1
  for (const side of [-1, 1]) {
    const x = side * 0.107
    // Boot, articulated lower and upper leg share continuous sections.
    loft(
      side,
      trousers,
      far
        ? [
            [x, 0.015, 0.076, 0.071, 0.141, boot],
            [x, 0.125, 0, 0.06, 0.068, boot],
            [x, knee, 0, 0.067],
            [x, 0.9, 0, 0.092],
          ]
        : [
            [x, 0.006, 0.06, 0.078, 0.149, 0x312827],
            [x, 0.039, 0.064, 0.08, 0.15, boot],
            [x, 0.092, 0.057, 0.074, 0.136, boot],
            [x, 0.135, 0, 0.063, 0.065, boot],
            [x, 0.25, 0, 0.073, 0.078, age > 1 ? trousers : boot],
            [x, 0.31, -0.009, 0.08, 0.084],
            [x, 0.428, 0, 0.067, 0.069],
            [x, knee, 0.005, 0.071, 0.078],
            [x, 0.539, 0, 0.076, 0.087],
            [x, 0.728, 0, 0.093, 0.108],
            [x, 0.861, 0, 0.098, 0.115],
            [x, 0.919, 0, 0.066],
          ],
      7,
    )
    const u = side * 0.252
    loft(
      side * 2,
      coat,
      far
        ? [
            [u, 0.748, 0, 0.041],
            [u, elbow, 0, 0.062],
            [side * 0.206, shoulder, 0, 0.084],
          ]
        : [
            [side * 0.159, 1.402, 0, 0.046],
            [side * 0.198, 1.39, 0, 0.068],
            [side * 0.221, 1.353, 0, 0.086, 0.09],
            [u, 1.292, 0, 0.077, 0.079],
            [u, 1.193, 0, 0.065, 0.066],
            [u, 1.16, 0, 0.074, 0.07, age === 0 ? trim : coat],
            [u, elbow, 0, 0.052, 0.057, age === 0 ? skin : coat],
            [u, 1.022, 0, 0.059, 0.061, age < 2 ? skin : coat],
            [u, 0.88, 0, 0.045, 0.048, age < 2 ? skin : coat],
            [u, 0.857, 0, 0.05, 0.053, age < 2 ? skin : boot],
          ],
      8,
      age < 2 ? 0.35 : dye,
    )
    if (!far) {
      loft(
        side * 2,
        skin,
        [
          [u, 0.879, 0, 0.034],
          [u, 0.823, 0.009, 0.043, 0.052],
          [u, palm, 0.004, 0.044, 0.058],
          [u, 0.73, 0, 0.025, 0.039],
          [u, 0.72, 0, 0.005],
        ],
        7,
      )
      // Piped sleeves follow the upper arm rigidly, clear of the elbow joint.
      loft(
        side * 2,
        age < 2 ? 0x6f322d : 0x343b4f,
        [
          [u, 1.134, 0, 0.072, 0.071],
          [u, 1.153, 0, 0.079, 0.077, trim],
          [u, 1.166, 0, 0.078, 0.076],
          [u, 1.201, 0, 0.072, 0.069],
        ],
        8,
        0.42,
      )
      loft(
        side * 2,
        trim,
        [
          [u, 1.191, 0, 0.073, 0.073],
          [u, 1.203, 0, 0.073, 0.071],
        ],
        8,
      )
      // A folded thumb sits opposite the cupped fingers when holding a tool.
      loft(
        side * 2,
        skin,
        [
          [u - 0.021 * side, 0.812, 0.036, 0.019],
          [u - 0.038 * side, 0.779, 0.053, 0.019],
          [u - 0.037 * side, 0.761, 0.046, 0.009],
        ],
        5,
      )
      loft(
        side * 2,
        boot,
        [
          [u, 0.869, 0, 0.051, 0.052],
          [u, 0.91, 0, 0.051, 0.053],
        ],
        7,
      )
      loft(
        side * 2,
        trim,
        [
          [u, 0.906, 0, 0.052, 0.054],
          [u, 0.916, 0, 0.051, 0.054],
        ],
        7,
      )
    }
  }
  // Waist, broad shoulders, shoulders taper into an overlapping neck.
  const hem = age < 2 ? (v === 3 ? 0.624 : 0.692) : 0.809
  loft(
    0,
    coat,
    far
      ? [
          [0, hem, 0, 0.231, 0.168],
          [0, 1.14, 0, 0.164, 0.118],
          [0, 1.395, 0, 0.234, 0.121],
          [0, 1.43, 0, 0.067],
        ]
      : [
          [0, hem, 0, 0.247, 0.166, trim],
          [0, hem + 0.028, 0, 0.247, 0.167],
          [0, 0.884, 0, 0.193, 0.137],
          [0, 1.027, 0, 0.155 * broad, 0.109],
          [0, 1.168, 0, 0.173 * broad, 0.125],
          [0, 1.304, 0.008, 0.206 * broad, 0.14],
          [0, 1.364, 0, 0.24 * broad, 0.132],
          [0, 1.397, 0, 0.189 * broad, 0.111],
          [0, 1.438, 0, 0.071, 0.08],
        ],
    12,
    dye,
  )
  if (!far) {
    loft(
      0,
      boot,
      [
        [0, 0.975, 0, 0.18 * broad, 0.142],
        [0, 1.045, 0, 0.174 * broad, 0.14],
      ],
      12,
    )
    loft(
      0,
      trim,
      [
        [-0.032, 1.007, 0.14, 0.031, 0.014],
        [0.032, 1.007, 0.14, 0.031, 0.014],
      ],
      5,
    )
    loft(
      0,
      age >= 2 ? 0x243047 : 0x994638,
      [
        [0, 1.284, 0.003, 0.216 * broad, 0.157],
        [0, 1.357, 0.009, 0.253 * broad, 0.149],
        [0, 1.42, 0, 0.134, 0.136],
        [0, 1.444, 0, 0.091, 0.094],
      ],
      12,
      0.43,
    )
    loft(
      0,
      trim,
      [
        [0, 1.285, 0, 0.218 * broad, 0.162],
        [0, 1.312, 0, 0.239 * broad, 0.164],
      ],
      12,
    )
    // Clasp and layered lapels meet under the throat.
    for (const d of [-1, 1])
      loft(
        0,
        age > 1 ? 0xf1dcc1 : 0xc6a777,
        [
          [d * 0.09, 1.409, 0.091, 0.022],
          [d * 0.06, 1.365, 0.147, 0.031],
          [d * 0.016, 1.316, 0.17, 0.014],
        ],
        5,
        0.18,
      )
    loft(
      0,
      trim,
      [
        [0, 1.304, 0.158, 0.021],
        [0, 1.304, 0.185, 0.024],
        [0, 1.304, 0.192, 0.007],
      ],
      8,
    )
    if (age < 2) {
      // Woven border and folded double front. Each pleat closes into the belt.
      loft(
        0,
        v % 2 ? 0x6b4953 : 0x7c4337,
        [
          [0, hem + 0.029, 0, 0.249, 0.171],
          [0, hem + 0.076, 0, 0.241, 0.164],
        ],
        12,
        0.46,
      )
      loft(
        0,
        trim,
        [
          [0, hem + 0.075, 0, 0.241, 0.165],
          [0, hem + 0.084, 0, 0.238, 0.162],
        ],
        12,
        0.11,
      )
      for (const side of [-1, 1]) {
        loft(
          0,
          coat,
          [
            [side * 0.07, hem + 0.018, 0.164, 0.024, 0.009],
            [side * 0.064, 0.853, 0.144, 0.017, 0.009],
            [side * 0.062, 0.98, 0.129, 0.019, 0.009],
          ],
          5,
          dye,
        )
        for (let j = 0; j < 3; j++) {
          const u = side * (0.042 + j * 0.061)
          const z = 0.174 - 2.142 * u * u
          loft(
            0,
            trim,
            [
              [u, hem + 0.032, z, 0.002],
              [u, hem + 0.054, z, 0.019, 0.012],
              [u, hem + 0.073, z, 0.002],
            ],
            5,
          )
        }
      }
      for (const d of [-1, 1]) {
        loft(
          d,
          0x995834,
          [
            [0.161 * d, 0.214, 0, 0.003],
            [0.151 * d, 0.245, 0, 0.026],
            [0.159 * d, 0.267, 0, 0.004],
          ],
          5,
        )
        loft(
          d,
          boot,
          [
            [0.107 * d, 0.101, 0.021, 0.077, 0.093],
            [0.107 * d, 0.238, 0, 0.081, 0.091],
          ],
          8,
        )
        loft(
          d,
          0x9b6539,
          [
            [0.107 * d, 0.239, 0, 0.082, 0.09],
            [0.107 * d, 0.277, 0, 0.087, 0.091],
          ],
          8,
        )
      }
    }
    // Sash and satchel over the shoulder. Tailored fastenings after industry.
    if (age < 2) {
      loft(
        0,
        0x673c29,
        [
          [-0.145, 0.974, 0.09, 0.029],
          [-0.022, 1.118, 0.146, 0.029],
          [0.111, 1.293, 0.143, 0.03],
          [0.176, 1.39, 0.046, 0.033],
        ],
        6,
      )
      loft(
        0,
        0x945532,
        [
          [-0.162, 0.872, 0.104, 0.06],
          [-0.165, 0.948, 0.13, 0.08, 0.057],
          [-0.161, 1.027, 0.111, 0.073, 0.061],
          [-0.161, 1.032, 0.112, 0.001],
        ],
        7,
      )
    } else
      for (let k = 0; k < 3; k++)
        loft(
          0,
          trim,
          [
            [0.021, 1.125 + 0.069 * k, 0.127, 0.015],
            [0.021, 1.125 + 0.069 * k, 0.148, 0.014],
          ],
          6,
        )
    loft(
      0,
      skin,
      [
        [0, 1.38, 0, 0.073],
        [0, 1.507, 0, 0.078],
      ],
      8,
    )
  }
  // Jaw, cheekbones, recessed eyes and a cranial cap share a centreline.
  loft(
    3,
    skin,
    far
      ? [
          [0, 1.422, 0, 0.083],
          [0, 1.51, 0.02, 0.146],
          [0, 1.688, 0, 0.136, 0.132, hair],
          [0, 1.763, 0, 0.026, 0.026, hair],
        ]
      : [
          [0, 1.432, 0.063, 0.036, 0.049],
          [0, 1.464, 0.045, 0.088, 0.107],
          [0, 1.533, 0.021, 0.13, 0.135],
          [0, 1.587, 0.016, 0.132, 0.13],
          [0, 1.681, 0, 0.129, 0.136],
          [0, 1.724, 0, 0.086, 0.106],
          [0, 1.747, 0, 0.013],
        ],
    14,
  )
  if (!far) {
    for (const sign of [-1, 1]) {
      const x = 0.056 * sign
      loft(
        3,
        skin,
        [
          [0.13 * sign, 1.521, 0, 0.018],
          [0.135 * sign, 1.56, 0, 0.027, 0.022],
          [0.129 * sign, 1.593, 0, 0.008],
        ],
        6,
      )
      loft(
        3,
        0xffebce,
        [
          [x, 1.541, 0.14, 0.013, 0.009],
          [x, 1.556, 0.14, 0.023, 0.012],
          [x, 1.57, 0.137, 0.016, 0.009],
        ],
        7,
      )
      loft(
        3,
        0x302331,
        [
          [x, 1.541, 0.15, 0.007],
          [x, 1.554, 0.153, 0.014, 0.01],
          [x, 1.567, 0.148, 0.012, 0.009],
          [x, 1.577, 0.138, 0.002],
        ],
        7,
      )
      loft(
        3,
        0xffeed7,
        [
          [x + 0.004, 1.558, 0.163, 0.005],
          [x + 0.004, 1.565, 0.164, 0.005],
        ],
        5,
      )
      loft(
        3,
        hair,
        [
          [x * 0.57, 1.584, 0.149, 0.007],
          [x, 1.596, 0.139, 0.011],
          [x * 1.5, 1.591, 0.114, 0.007],
        ],
        5,
      )
    }
    loft(
      3,
      skin,
      [
        [0, 1.508, 0.15, 0.013],
        [0, 1.529, 0.162, 0.023, 0.024],
        [0, 1.573, 0.134, 0.012],
      ],
      7,
    )
    loft(
      3,
      0x763e36,
      [
        [-0.032, 1.494, 0.144, 0.004],
        [0, 1.49, 0.152, 0.006],
        [0.032, 1.494, 0.144, 0.004],
      ],
      5,
    )
    loft(
      3,
      hair,
      [
        [0, 1.452, -0.088, 0.087, 0.038],
        [0, 1.542, -0.076, 0.142, 0.101],
        [0, 1.627, -0.012, 0.147, 0.16],
        [0.012, 1.705, -0.007, 0.143, 0.141],
        [0, 1.762, 0, 0.097, 0.106],
        [0, 1.786, -0.024, 0.01],
      ],
      13,
    )
    if ((v === 1 && age >= 2) || (v === 2 && age < 2)) {
      // Curled forelock and side burns rather than a single smooth dome.
      for (let i = 0; i < 6; i++) {
        const a = (i - 2.5) * 0.508,
          x = Math.sin(a),
          z = Math.cos(a)
        const y = 1.616 - 0.042 * Math.abs(x)
        loft(
          3,
          hair,
          [
            [x * 0.141, y, z * 0.124, 0.019],
            [x * 0.126, y + 0.064, z * 0.134, 0.047],
            [x * 0.093, 1.754, z * 0.079, 0.04],
          ],
          7,
        )
      }
    }
    if (v === 0 || v === 3) {
      loft(
        3,
        hair,
        [
          [0.08, 1.67, 0.093, 0.062],
          [0.01, 1.658, 0.112, 0.067],
          [-0.085, 1.614, 0.086, 0.046],
          [-0.145, 1.536, 0.061, 0.004],
        ],
        7,
      )
      if (age < 2)
        loft(
          3,
          hair,
          [
            [0, 1.65, -0.121, 0.045],
            [0, 1.756, -0.117, 0.084],
            [0, 1.807, -0.097, 0.071],
            [0, 1.834, -0.086, 0.005],
          ],
          8,
        )
    }
    if (v === 3)
      loft(
        3,
        hair,
        [
          [0, 1.636, -0.119, 0.093],
          [0.003, 1.482, -0.166, 0.07],
          [0.018, 1.344, -0.17, 0.048],
          [0.011, 1.218, -0.163, 0.013],
        ],
        7,
      )
    if (v === 2) {
      // Tapered locks and moustache leave a visible smile.
      for (const sign of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          const x = sign * (0.032 + j * 0.031)
          loft(
            3,
            hair,
            [
              [x * 0.81, 1.397 + j * 0.031, 0.117 - j * 0.009, 0.014],
              [x, 1.464 + j * 0.025, 0.119 - j * 0.012, 0.031],
              [x * 1.141, 1.481 + j * 0.036, 0.119 - j * 0.017, 0.019],
            ],
            7,
          )
        }
        loft(
          3,
          hair,
          [
            [sign * 0.004, 1.518, 0.154, 0.008],
            [sign * 0.037, 1.513, 0.155, 0.013],
            [sign * 0.061, 1.504, 0.138, 0.004],
          ],
          6,
        )
      }
      loft(
        3,
        hair,
        [
          [0, 1.399, 0.098, 0.018],
          [0, 1.455, 0.078, 0.097, 0.076],
          [0, 1.482, 0.046, 0.109, 0.096],
        ],
        9,
      )
    }
    if (age < 2 && v === 1)
      loft(
        3,
        0xd4974c,
        [
          [0, 1.614, 0, 0.143, 0.152],
          [0, 1.647, 0, 0.249, 0.26],
          [0, 1.669, 0, 0.254, 0.256],
          [0, 1.715, 0, 0.172, 0.172],
          [0, 1.746, 0, 0.146, 0.146, 0x8d4f2e],
          [0, 1.779, 0, 0.124, 0.124, trim],
          [0, 1.864, 0, 0.013],
        ],
        14,
      )
    else if (age >= 2 && v !== 3)
      loft(
        3,
        age === 2 ? 0x8b502c : 0x243d58,
        [
          [0, 1.609, 0.031, 0.151, 0.216],
          [0, 1.636, 0.043, 0.158, 0.225],
          [0, 1.655, 0, 0.163, 0.167],
          [0, 1.759, 0, 0.135, 0.13],
          [0, 1.784, 0, 0.006],
        ],
        13,
        0.25,
      )
    else
      loft(
        3,
        age === 3 ? 0x43658e : 0xb95131,
        [
          [0, 1.62, 0, 0.158, 0.16],
          [0, 1.658, 0, 0.168, 0.171],
        ],
        12,
        0.64,
      )
  }
  const mesh = s.mesh()
  mesh.setAttribute('joint', new Float32BufferAttribute(parts, 4))
  for (const name of channels)
    mesh.setAttribute(
      name,
      new InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(DynamicDrawUsage),
    )
  return mesh
}
const rig = `
attribute vec4 joint,figure,gestureAngles;
attribute vec4 legs,arms,spine;
vec2 turn(vec2 p,float theta){
 float c=cos(theta),s=sin(theta);
 return mat2(c,s,-s,c)*p;
}
void bend(inout vec3 p,inout vec3 n,float pivot,float a){
 p.yz=turn(p.yz-vec2(pivot,0.),a)+vec2(pivot,0.);
 n.yz=turn(n.yz,a);
}
void gesture(inout vec3 p,inout vec3 n){
 float part=abs(joint.x);
 if(part==1.){
   vec2 angles=joint.x<0.?legs.xy:legs.zw;
   float kneeMix=1.-smoothstep(.42,.54,p.y);
   float ankleMix=1.-smoothstep(.11,.17,p.y);
   bend(p,n,.08,-(angles.x+angles.y)*ankleMix);
   bend(p,n,.48,angles.y*kneeMix);
   bend(p,n,.88,angles.x);
 }else{
   if(part==2.){
    vec2 angles=joint.x<0.?arms.xy:arms.zw;
    bend(p,n,1.066,angles.y*(1.-smoothstep(1.016,1.108,p.y)));
    bend(p,n,1.365,angles.x);
    float side=sign(joint.x);
    vec2 shoulder=vec2(.221*side,1.365);
    float swing=side*(side<0.?gestureAngles.x:gestureAngles.y);
    p.xy=turn(p.xy-shoulder,swing)+shoulder;
    n.xy=turn(n.xy,swing);
    p.x-=spine.w*sign(joint.x)*(1.-smoothstep(.851,1.25,position.y));
   }
   if(part==3.){
     float child=1.-smoothstep(2.,19.,figure.y);
     vec3 chin=vec3(0.,1.46,0.);
     p=chin+(p-chin)*(1.+child*.27);
     if(joint.w>.5&&figure.y<18.)p=chin;
     p.x*=1.+.24*figure.w;
     bend(p,n,1.481,gestureAngles.z);
     p.xz=turn(p.xz,spine.y);
     n.xz=turn(n.xz,spine.y);
   }
   if(part==0.)p.x*=1.+figure.w*(.77-smoothstep(1.08,1.36,p.y));
   p.y+=gestureAngles.w*smoothstep(1.,1.33,p.y);
   bend(p,n,1.,spine.x*(part==2.?1.:smoothstep(.9,1.21,position.y)));
 }
 p.y+=spine.z;
}
`
export function citizens(ghost = false) {
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  if (ghost) {
    material.transparent = true
    material.depthWrite = false
  }
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      rig +
      'varying float formKind;\n' +
      shader.vertexShader
        .replace(
          '#include <color_vertex>',
          `
          vColor=vec3(color);
          formKind=figure.z;
          if(joint.z==1.){
            vec3 base=mix(vec3(.13,.047,.029),vec3(.71,.33,.16),smoothstep(.0,.82,figure.x));
            vColor=mix(base,vec3(.94,.672,.452),smoothstep(.66,1.,figure.x));
          }else if(joint.z==2.){
            vColor=mix(vColor,vec3(.59,.57,.53),smoothstep(48.,79.,figure.y));
          }else{
            #ifdef USE_INSTANCING_COLOR
              vColor*=mix(vec3(1.),.24+instanceColor*1.24,joint.y);
            #endif
          }
          if(figure.z==1.)vColor=mix(vColor,vec3(.12,.65,.69),.72);
          if(figure.z==2.)vColor=joint.z==3.?vec3(.72,1.,.71):mix(vColor,vec3(.043,.16,.18),.65);
          if(figure.z==3.)vColor=mix(vec3(.16,.231,.23),vec3(.83,.64,.32),clamp(dot(vColor,vec3(.43,.54,.16)),.0,1.));
          if(joint.z==4.&&figure.z==3.)vColor=vec3(.96,.71,.227);

        `,
        )
        .replace(
          '#include <beginnormal_vertex>',
          '#include <beginnormal_vertex>\nvec3 posed=position;gesture(posed,objectNormal);',
        )
        .replace('#include <begin_vertex>', 'vec3 transformed=posed;')
    shader.fragmentShader =
      'varying float formKind;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      if(abs(formKind-1.)<.1 || formKind>3.9){
        float rim=1.-abs(dot(normalize(vViewPosition),normal));
        diffuseColor.a=min(.84,(formKind<2.?.31:.045)+rim*rim*.53);
        outgoingLight=mix(outgoingLight,vec3(.33,.82,.95),.34+rim*.62);
      }
      if(formKind>1.9&&formKind<3.1){
        float edge=1.-abs(dot(normalize(vViewPosition),normal));
        outgoingLight+=edge*edge*(formKind<2.5?vec3(.075,.37,.33):vec3(.14,.12,.062));
      }
      #include <opaque_fragment>`,
      )
  }
  return material
}

// Match the visible pose in the directional shadow pass, including held tools.
export function figureDepth() {
  const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader =
      rig +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        'vec3 transformed=position, dummyNormal=normal;gesture(transformed,dummyNormal);',
      )
  }
  return m
}
