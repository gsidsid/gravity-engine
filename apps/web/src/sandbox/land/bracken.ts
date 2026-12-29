import { random } from './field.ts'
import { lighting, air } from './atmosphere.ts'
import { planting } from './foliage.ts'
import { airflowGLSL } from '../particles/airflow.ts'
import { detailGLSL } from '../view/detail.ts'
import { floorDetail } from './duff.ts'

type Point = [number, number, number]

// Actual blades, unfurling fronds, leaf litter, split timber and root crowns.
// trait.zw records where each blade or section makes contact. A long root
// can follow several terrain triangles without floating above a hollow.
export function floorShape(layer: number) {
  const positions: number[] = [],
    traits: number[] = [],
    normals: number[] = [],
    indices: number[] = []
  const rnd = random(layer === 10 ? 912 : 51 + layer)
  function vertex(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    kind: number,
    value: number,
    dx: number,
    dz: number,
  ) {
    const k = positions.length / 3
    positions.push(x, y, z)
    const s = 1 / Math.max(0.0001, Math.hypot(nx, ny, nz))
    normals.push(nx * s, ny * s, nz * s)
    traits.push(kind, value, dx, dz)
    return k
  }
  const ribbon = (k: number) => indices.push(k - 2, k - 1, k, k - 1, k + 1, k)
  function shoot(
    kind: number,
    a: number,
    x: number,
    z: number,
    h: number,
    len: number,
    w: number,
    n: number,
  ) {
    const c = Math.cos(a),
      s = Math.sin(a),
      twist = rnd() - 0.5
    const value = 0.76 + 0.49 * rnd()
    for (let j = 0; j <= n; j++) {
      const t = j / n
      const u = len * t * (0.19 + 0.81 * t),
        v = twist * t * t * 0.16
      const y = h * t * (1.49 - 0.49 * t) - (kind === 2 ? 0.094 : 0.063) * t * t * t - 0.013
      const width = w * (kind === 0 ? 1 - 0.95 * t * t : 0.04 + Math.sin(t * 3.1) * 0.93)
      const turn = a + twist * t
      const k = positions.length / 3
      for (const side of [-1, 1]) {
        const across = width * side
        const nx = -c * (1 - t) + 0.5 * s * side
        const nz = -s * (1 - t) - 0.5 * c * side
        vertex(
          x + c * u - s * v - Math.sin(turn) * across,
          y + across * (twist + 0.13),
          z + s * u + c * v + Math.cos(turn) * across,
          nx,
          0.35 + t,
          nz,
          kind,
          value * (0.53 + 0.54 * t + 0.066 * side),
          x,
          z,
        )
      }
      if (j) ribbon(k)
    }
  }
  if (layer === 14 || layer === 15) {
    // Low woody heath. The short and long views share every stem,
    // including lean, branch angle, terminal height and rooting point.
    // Nearer than nineteen metres each spray resolves into folded leaves.
    const stems = random(82)
    for (let i = 0; i < 7; i++) {
      const a = i * 2.39 + stems() * 1.37,
        c = Math.cos(a),
        s = Math.sin(a)
      const r = 0.031 + 0.296 * stems(),
        x = r * c,
        z = r * s
      const h = 0.318 + 0.398 * stems(),
        reach = 0.178 + 0.355 * stems()
      const value = 0.743 + 0.37 * stems()
      const fine = layer === 15
      const count = fine ? 7 : 3
      for (let j = 0; j <= count; j++) {
        const t = j / count,
          u = t * reach * (0.428 + 0.572 * t)
        const y = h * t * (1.47 - 0.625 * t) - 0.041
        const px = x + c * u,
          pz = z + s * u
        const w = fine ? 0.009 - 0.005 * t : 0.124 + 0.124 * Math.sin(t * 3.06)
        const k = positions.length / 3
        for (const side of [-1, 1])
          vertex(
            px - w * s * side,
            y + 0.031 * w * side,
            pz + w * c * side,
            -c,
            0.793 + t,
            -s,
            // Negative kind carries the across coordinate of a distant
            // spray. At close range individual blades have their own mesh.
            fine ? 1 : side * 0.5 - 1.5,
            fine ? value * (0.41 + 0.76 * t) : t,
            x,
            z,
          )
        if (j) ribbon(k)
        if (!fine || j < 2) continue
        const angle = a + 2.453 * j + 0.78 * rnd(),
          dx = Math.cos(angle),
          dz = Math.sin(angle)
        const length = (0.104 + 0.123 * rnd()) * (1 - 0.52 * t * t),
          lift = 0.083 * rnd() + 0.019
        const light = value * (0.44 + 0.714 * t) * (0.74 + 0.44 * rnd())
        const across = length * (0.114 + 0.192 * rnd())
        // Asymmetric folded margins and an arcing central vein.
        for (let q = 0; q <= 3; q++) {
          const f = q / 3,
            spread = across * (0.049 + 0.964 * Math.sin(3.12 * f))
          const at = positions.length / 3
          for (const side of [-1, 0, 1]) {
            const bank = spread * side * (side < 0 ? 0.7 : 1)
            vertex(
              px + f * length * dx - bank * dz,
              y + lift * f * (1.829 - f) - 0.263 * Math.abs(bank),
              pz + f * length * dz + bank * dx,
              -0.61 * dx - 0.646 * side * dz + f * dx,
              0.831,
              -0.61 * dz + 0.646 * side * dx + f * dz,
              1,
              light * (0.717 + 0.484 * f + 0.08 * side),
              x,
              z,
            )
          }
          if (q)
            for (let side = at; side < at + 2; side++)
              indices.push(side - 3, side - 2, side, side - 2, side + 1, side)
        }
      }
    }
  } else if (layer === 9 || layer === 10) {
    const count = layer === 9 ? 47 : 19
    for (let i = 0; i < count; i++) {
      const a = i * 2.399 + rnd() * 1.3,
        r = 0.68 * Math.sqrt(rnd())
      const x = r * Math.cos(a),
        z = r * Math.sin(a)
      const kind = i % 7 === 3 ? 1 : 0
      const h = 0.14 + 0.162 * rnd()
      shoot(
        layer === 10 ? 0 : kind,
        a + rnd() * 3.11,
        x,
        z,
        h,
        0.1 + 0.156 * rnd(),
        (layer === 9 ? (kind ? 0.043 : 0.012) : 0.023) * (0.63 + 0.69 * rnd()),
        layer === 9 ? 3 : 1,
      )
    }
    if (layer === 9)
      for (let i = 0; i < 9; i++) {
        // Serrated, cupped fallen leaves. Both edges track the actual ground.
        const a = rnd() * 6.283,
          c = Math.cos(a),
          s = Math.sin(a)
        const x = (rnd() - 0.5) * 0.89,
          z = (rnd() - 0.5) * 0.89
        const length = 0.045 + 0.15 * rnd(),
          value = 0.57 + 0.65 * rnd()
        for (let j = 0; j <= 4; j++) {
          const t = j * 0.25
          const u = length * (t - 0.5),
            w = (0.03 + Math.sin(3.141 * t)) * 0.219 * length
          const k = positions.length / 3
          for (const side of [-1, 1]) {
            const px = x + c * u - s * side * w,
              pz = z + s * u + c * side * w
            vertex(
              px,
              0.007 + 0.028 * t * t + 0.32 * w * side,
              pz,
              0.45 * side * s,
              1,
              -0.45 * side * c,
              2,
              value * (0.97 + 0.16 * side),
              px,
              pz,
            )
          }
          if (j) ribbon(k)
        }
      }
  } else if (layer === 11) {
    // Alternating leaflets on a curved rachis, smaller towards the tip.
    for (let leaf = 0; leaf < 7; leaf++) {
      const a = 2.391 * leaf + 0.82 * rnd(),
        c = Math.cos(a),
        s = Math.sin(a)
      const length = 0.37 + 0.41 * rnd(),
        h = 0.237 + 0.44 * rnd(),
        bow = (rnd() - 0.5) * 0.23
      const color = 0.76 + 0.34 * rnd()
      let prev = 0
      for (let j = 0; j <= 11; j++) {
        const t = j / 11,
          u = length * t * (0.48 + 0.52 * t),
          drift = bow * t * t
        const x = u * c - s * drift,
          z = u * s + c * drift
        const y = h * (t * (2.16 - 1.39 * t) + 0.059 * Math.sin(t * 5.4)) - 0.037
        const width = 0.011 * (1.01 - t)
        const k = positions.length / 3
        const sideLight = color * (0.47 + 0.75 * t)
        for (const side of [-1, 1])
          vertex(x - s * side * width, y, z + c * side * width, -c, 0.85 + t, -s, 1, sideLight, 0, 0)
        if (j) indices.push(prev, prev + 1, k, prev + 1, k + 1, k)
        prev = k
        if (j < 2) continue
        for (const side of [-1, 1]) {
          const span = side * (0.012 + 0.124 * Math.sin(t * 3.13)) * (0.88 + 0.23 * rnd())
          const midX = x - s * span * 0.62 + c * 0.026,
            midZ = z + c * span * 0.62 + s * 0.026
          const tint = sideLight * (1 + 0.063 * side)
          const id = vertex(x, y, z, -c, 0.53, -s, 1, tint * 0.63, 0, 0)
          vertex(
            midX - c * 0.027,
            y + 0.016,
            midZ - s * 0.027,
            -c + 0.53 * s * side,
            0.76,
            -s - 0.53 * c * side,
            1,
            tint * 0.86,
            0,
            0,
          )
          vertex(midX, y + 0.032, midZ, -c, 0.63 + t, -s, 1, tint, 0, 0)
          vertex(
            midX + c * 0.026,
            y + 0.014,
            midZ + s * 0.026,
            -c - 0.53 * s * side,
            0.66,
            -s + 0.53 * c * side,
            1,
            tint * 0.93,
            0,
            0,
          )
          vertex(
            x - s * span + c * 0.084,
            y - 0.023,
            z + c * span + s * 0.084,
            -0.31 * c,
            1,
            -0.31 * s,
            1,
            tint * 1.183,
            0,
            0,
          )
          indices.push(
            id,
            id + 1,
            id + 2,
            id,
            id + 2,
            id + 3,
            id + 1,
            id + 4,
            id + 2,
            id + 3,
            id + 2,
            id + 4,
          )
        }
      }
    }
  } else {
    function trunk(
      kind: number,
      a: Point,
      b: Point,
      base: number,
      tip: number,
      arc: number,
      sides = 9,
    ) {
      const sx = b[0] - a[0],
        sz = b[2] - a[2]
      const d = Math.max(0.0001, Math.hypot(sx, sz)),
        c = sx / d,
        s = sz / d
      const slices = base > 0.1 ? 13 : 8
      const phase = 6.28 * rnd()
      for (let j = 0; j <= slices; j++) {
        const t = j / slices
        const bend = arc * Math.sin(Math.PI * t) * Math.sin(4.1 * t + phase)
        const x = a[0] + sx * t - s * bend,
          z = a[2] + sz * t + c * bend
        const y =
          a[1] + (b[1] - a[1]) * (kind === 3 ? 1 - (1 - t) ** 3 : t) + 0.034 * Math.sin(t * 9.7 + phase)
        const radius = tip + (base - tip) * (kind === 3 ? (1 - t) ** 1.69 : 1 - t)
        const ring = positions.length / 3
        for (let side = 0; side < sides; side++) {
          const phi = (side * 6.283185) / sides
          const r = radius * (1 + 0.116 * Math.sin(phi * 3 + t * 5.3) + 0.091 * Math.sin(4 * phi + t))
          const q = Math.cos(phi),
            up = Math.sin(phi)
          const k = vertex(
            x - s * q * r,
            y + up * r,
            z + c * q * r,
            -s * q,
            up,
            c * q,
            kind,
            0.79 + 0.18 * up + 0.143 * rnd(),
            x,
            z,
          )
          const next = ring + ((side + 1) % sides)
          if (j) indices.push(k - sides, next - sides, k, k, next - sides, next)
        }
        if (j === 0 || j === slices) {
          for (let q = 1; q < sides - 1; q++) indices.push(ring, ring + q, ring + q + 1)
        }
      }
    }
    if (layer === 12) {
      for (let j = 0; j < 7; j++) {
        const a = j * 0.89 + rnd() * 0.46,
          c = Math.cos(a),
          s = Math.sin(a)
        const reach = 0.94 + 1.31 * rnd()
        trunk(
          3,
          [0.12 * c, 0.31 + 0.27 * rnd(), 0.12 * s],
          [c * reach, -0.073, s * reach],
          0.203 + 0.131 * rnd(),
          0.017,
          0.23,
        )
        if (j % 2 === 0)
          trunk(
            3,
            [0.49 * c, 0.086, 0.49 * s],
            [1.33 * c + 0.51 * s, -0.04, 1.33 * s - 0.51 * c],
            0.137,
            0.021,
            0.25,
            7,
          )
      }
    } else {
      trunk(4, [-1.74, 0.091, 0], [1.76, 0.059, 0], 0.172, 0.135, 0.071, 13)
      trunk(4, [-0.41, 0.086, 0.04], [0.81, 0.164, 0.58], 0.087, 0.021, 0.143, 7)
      trunk(4, [0.626, 0.074, -0.02], [0.91, 0.473, -0.37], 0.084, 0.026, 0.091, 8)
    }
  }
  return { positions, traits, normals, indices }
}

export const floorVertex =
  '#define CLOSE_GROWTH\n' +
  lighting +
  detailGLSL +
  floorDetail +
  airflowGLSL +
  planting +
  `
attribute vec3 position,treeNormal;
attribute vec4 origin,detail,trait;
uniform float layer;
uniform vec3 extent;
uniform vec2 direction;
uniform vec4 focus;
uniform sampler2D cover,shadows;
varying vec3 tint,surfacePoint,normalAt;
varying vec3 eye;
varying vec2 info;
void main(){
  vec3 p=origin.xyz;
  vec3 sight=cameraPosition-(world*vec4(p,1.)).xyz;
  float distanceM=length(sight);
  float seed=detail.z;
  float angle=6.283185*seed;
  float kind=trait.x;
  bool lawn=layer<10.5;
  bool root=layer==12.;
  bool fallen=layer==13.;
  bool heath=layer>13.5;
  float outer=lawn?30.:root?39.:fallen?38.:heath?82.:35.;
  float fade=1.-smoothstep(.71*outer,outer,distanceM);
  vec3 part=position;
  float h=origin.w;
  float width=lawn?.93+.34*fract(19.41*seed):root?min(1.58,h*.068):h;
  if(root)h=width;
  // Vary reach and profile around each actual tree. Roots and split
  // timber have a separate terrain sample at every longitudinal section.
  vec2 v=vec2(cos(angle),sin(angle));
  mat2 turn=mat2(v.x,v.y,-v.y,v.x);
  vec2 foot=trait.zw;
  if(root){
    float fork=sin(seed*19.14+3.12*part.z+2.38*part.x);
    part.xz+=.107*fork*vec2(-part.z,part.x);
    foot=part.xz;
  }
  if(!lawn||kind>1.5)width*=fade;
  else part.xz=mix(foot,part.xz,fade);
  foot=turn*foot*width;
  p.y=landPoint(vec3(p.x+foot.x,p.y,p.z+foot.y)).y;
  part.xz=turn*part.xz*width;
  part.y*=h*fade;
  float green=1.-step(1.5,kind);
  float tension=fract(72.13*seed);
  // The shared airflow, so a landing ship presses fronds down and outwards.
  vec3 push=green>.5?airBend(airAt((world*vec4(p+vec3(0.,.6*h*fade,0.),1.)).xyz).xyz,8.):vec3(0.);
  float gust=sin(gustPhase(p.xz,prevailing.xy))+.56*sin(p.x*.43+p.z*1.16-prevailing.z*4.27);
  part.xz+=push.xz*max(.0,part.y)*(.42+.13*gust+.2*tension);
  part.y*=1.-.5*dot(push,push);
  if(layer==11.){
    part.y+=.067*h*fade*sin(6.45*part.x+3.41*part.z+seed*21.2);
    part.xz*=.71+.52*fract(seed*6.7);
  }
  if(layer==9.||layer==10.)part.y*=.86+.41*tension;
  if(heath){
    float lean=sin(73.67*seed+2.093*foot.x-4.12*foot.y);
    part.xz+=part.y*vec2(.184*lean,-.126*tension);
    part.y*=.789+.694*fract(81.39*seed);
  }
  p+=part;
  surfacePoint=p;
  eye=sight;
  normalAt=treeNormal;
  normalAt.xz=turn*normalAt.xz;
  float tone=detail.w;
  vec3 leaf=mix(vec3(.109,.223,.062),vec3(.44,.393,.177),tone);
  if(layer==11.)leaf=mix(vec3(.103,.221,.062),vec3(.301,.371,.098),tone);
  if(heath)leaf=mix(vec3(.114,.229,.073),vec3(.38,.333,.106),.62*tone+.336*tension);
  if(kind<1.5&&kind>.5)leaf*=vec3(.877,1.076,.902);
#ifdef MEADOW
  leaf*=vec3(1.036,1.22,.96);
#endif
  if(kind>1.5)leaf=mix(vec3(.21,.111,.053),vec3(.547,.336,.133),tension);
  if(kind>2.5){
    leaf=root&&abs(tone-3.)<.2?vec3(.319,.295,.241):vec3(.216,.17,.134);
    leaf=mix(leaf,vec3(.157,.213,.076),smoothstep(.34,.9,.61*tension+.37*treeNormal.y)*.81);
  }
  illuminate(p,detail.xy);
  vec4 overhead=texture2D(cover,(p.xz-extent.xy)/extent.z+.5);
  vec2 stamp=crownShade(p.xz,overhead.rg);
  vec2 contact=rootShade(shadowsTexture,shadowsSampler,focus,p.xz,distanceM,overhead.a);
  illumination.r*=1.-.817*sat(dapple(p,sun,sat(stamp.r+.54*stamp.g))+.41*contact.r);
  illumination.g*=1.-.37*sat(stamp.g+.84*contact.g);
  float ao=mix(.57,1.,smoothstep(-.013,.186,part.y));
  if(kind>1.5)ao=.83+.17*sat(treeNormal.y);
  float value=kind<0.?.58+.731*trait.y:trait.y;
  tint=leaf*value*ao*(.85+.33*fract(67.71*seed));
  info=vec2(kind,trait.y);
  gl_Position=worldViewProjection*vec4(p,1.);
}
`
export const floorFragment =
  air +
  `
varying vec3 tint,surfacePoint,normalAt,eye;
varying vec2 info;
uniform sampler2D relief,shoots;
void main(){
  vec3 n=normalize(normalAt);
  vec3 v=normalize(eye);
  vec3 color=tint;
  if(info.x<-.5){
    vec4 twig=texture2D(shoots,vec2(info.x+2.,.501+.495*info.y));
    if(twig.a<.312)discard;
    color*=.669+.72*twig.r/twig.a;
  }
  float wood=step(2.5,info.x);
  vec2 uv=vec2(surfacePoint.x+.42*surfacePoint.z,surfacePoint.z-1.14*surfacePoint.y);
  vec4 tissue=texture2D(relief,uv*1.34);
  float wet=climateAir.y;
  color*=1.-.17*wet;
  if(wood>.5){
    float plate=smoothstep(.22,.74,tissue.g*.43+tissue.r*.51+.13*tissue.b);
    color*=.739+.51*plate;
    n=normalize(n+.61*(tissue.rgb-.5));
  }else color*=.84+.32*tissue.a;
  float incidence=dot(n,sun);
  float back=pow(sat(-dot(v,sun)),5.);
  float diffuse=mix(.36+.61*abs(incidence)+.319*back,.036+.94*max(.0,incidence),wood);
  vec3 fill=vec3(.672,.742,.804)*(.81+.19*n.y)*illumination.g;
  vec3 direct=beamTint()*illumination.r;
  float sheen=pow(sat(dot(n,normalize(v+sun))),mix(39.,91.,wet));
  float glancing=pow(1.-sat(abs(dot(n,v))),3.);
  color=color*(fill+direct*diffuse)+(.052+.23*wet)*sheen*direct;
  color+=vec3(.024,.042,.054)*glancing*wet*illumination.g;
  gl_FragColor=vec4(haze(color),1.);
}
`
