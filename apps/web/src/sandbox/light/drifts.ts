import '@babylonjs/core/Engines/Extensions/engine.renderTarget'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import { BankGround, bankFootprint } from '../citykit/snowline'
import type { PortTheme } from '../berths/reserve'
import { RADIUS } from '../simulation/body'
import { groundFaces } from '../illumination/bounds'
import { portCoverage, reflectedSurface, surfaceOutputs } from './glsl'
import { sheets } from './ledger'
import { packDeposit, type Deposit } from './matter'
import { sheetRead, snowNoise, snowRead, type SnowSheets } from './snow'
import { across, bankCount, bankReach, bankStart, finest, gridCells, ringPlaces, rings, sinks } from './rings'

// Snow deep enough to stand out is ground of its own: a mesh around the lens
// that rises where the snow sheets say so. Banks and drifts then hide what is
// behind them, throw shadows and show a silhouette. Where the snow is thinner
// than `sinks` the mesh runs below the ground, and the weather stage draws the
// last centimetres as a relief on whatever lies there.
//
// Five square grids lie inside each other, each with cells twice as wide as
// the one before. Near its rim a grid takes the shape of the next one, so no
// gap opens between them.

const reading = sheetRead + bankFootprint + String.raw`
uniform vec4 places[${rings}];  // origin x and z, cell, half width, all in metres
uniform vec3 eyeAt;
uniform int firstBank;
// Thickness and crust. Neighbouring samples, including the shadow walk,
// may leave either window even when the central sample is valid.
vec2 driftAt(vec2 p,float k){
  float support=bankSupport(p);
  if(support<=0.)return vec2(0.);
  if(k>0.&&!holdsSnow(nearTiles,p,NEARPIECE,${sheets.near.texel * 0.5}))k=0.;
  vec2 drift=vec2(0.);
  if(k<1.&&holdsSnow(wideTiles,p,WIDEPIECE,${sheets.wide.texel * 0.5}))drift=textureLod(wideBed,p/WIDE,0.).ag;
  if(k>0.)drift=mix(drift,textureLod(nearBed,p/NEAR,0.).ag,k);
  // Sink the geometry gradually into the matching surface relief.
  float view=length(vec3(p-eyeAt.xz,eyeAt.y-drift.x));
  return drift*support*wideSnow(p,eyeAt)*stays(drift.x,view);
}
`

export const vertexSource =
  `precision highp float;
precision highp int;
attribute vec3 position;   // steps east and south, and which grid
uniform mat4 world,viewProjection;
varying vec3 site;
varying vec3 away;
varying float cellOf;
uniform vec3 lensAt;
uniform float bankBend;
` +
  snowNoise +
  `uniform highp sampler2D nearBed,wideBed;
` +
  reading +
  String.raw`
void main(){
  vec4 grid=places[int(position.z)+firstBank];
  cellOf=grid.z;
  vec2 p=grid.xy+position.xy*grid.z,d=abs(p-eyeAt.xz)/grid.w;
  float turn=smoothstep(.72,.92,max(d.x,d.y));
  p-=mod(position.xy,2.)*grid.z*turn;
  float deep=driftAt(p,nearSnow(p,eyeAt)).x;
  float y=deep-${sinks.toFixed(3)};
  site=vec3(p.x,y,p.y);
  vec4 at=world*vec4(site,1.);
  // Same physical chart and optical fall as the underlying pavement.
  at.y-=dot(at.xz,at.xz)*bankBend;
  away=at.xyz-lensAt;
  gl_Position=viewProjection*at;
}`

export const fragmentSource =
  `precision highp float;
precision highp int;
varying vec3 site;
varying vec3 away;
varying float cellOf;
uniform mat4 world;
uniform vec3 toSun;
uniform float pixel;       // width of a pixel one metre away
` +
  snowNoise +
  snowRead +
  reflectedSurface +
  surfaceOutputs +
  portCoverage +
  reading +
  String.raw`
float deepAt(vec2 p,float k){return driftAt(p,k).x;}
void main(){
  if(!commissioned(gl_FragCoord.xy))discard;
  vec2 q=site.xz;
  // A coarse cell may have three supported corners over a cut. Never
  // interpolate a triangle into the void, even from underneath.
  if(bankSupport(q)<=0.)discard;
  // A finer grid has the word inside its own square.
  for(int i=firstBank;i<${rings - 1};i++){
    vec4 g=places[i];
    vec2 d=abs(q-g.xy);
    if(max(d.x,d.y)<g.w-.001&&g.z<cellOf-.001)discard;
  }
  float px=length(away)*pixel,k=nearSnow(q,eyeAt),relief=wideSnow(q,eyeAt);
  float cell_=mix(${sheets.wide.texel.toFixed(3)},${sheets.near.texel.toFixed(4)},k);
  float e=max(cell_*.9,px);
  vec2 drift=driftAt(q,k);
  float s=drift.x,crust=drift.y;
  // Each pixel decides where the mesh ends. Its cells would show as steps. A
  // narrow pit in a high bank stays closed, or one would look through the bank.
  if(s<${(sinks - 0.03).toFixed(3)}&&site.y<.08)discard;
  float a=deepAt(q+vec2(e,0.),k),b=deepAt(q-vec2(e,0.),k),c=deepAt(q+vec2(0.,e),k),d=deepAt(q-vec2(0.,e),k);
  vec2 dip=vec2(a-b,c-d)/(2.*e);
  // Lumps from a fist to a stride, more in what a plough has thrown.
  float f=max(.02,px*1.2),lumps=(1.-smoothstep(.03,.3,px))*(.10+.22*crust);
  vec2 lump=vec2(clodAt(q+vec2(f,0.),px)-clodAt(q-vec2(f,0.),px),clodAt(q+vec2(0.,f),px)-clodAt(q-vec2(0.,f),px))/(2.*f)*lumps;
  lump/=max(1.,length(lump)/1.2);
  vec4 grit=grainAt(q,px);
  float rough_=(1.-smoothstep(.012,.09,px))*deposit[2].z;
  vec3 n=normalize(vec3(-dip-(lump+grit.rg*rough_)*relief,1.).xzy);
  // Hollows see less sky, small ones and those between two banks.
  float w=1.4;
  float ring1=.25*(a+b+c+d)-s;
  float ring2=.25*(deepAt(q+vec2(w,0.),k)+deepAt(q-vec2(w,0.),k)+deepAt(q+vec2(0.,w),k)+deepAt(q-vec2(0.,w),k))-s;
  float ao=(1.-.4*clamp(ring1/(e*1.2),0.,1.))*(1.-.45*clamp(ring2/.5,0.,1.));
  // The shadow of a crest on the slope behind it. Rays do not know this mesh.
  float lit=1.,flat_=length(toSun.xz);
  if(toSun.y>.01){
    vec2 way=toSun.xz/max(flat_,1e-4);float climb=toSun.y/max(flat_,1e-4),dark=0.;
    for(int i=1;i<=10;i++){
      float t=float(i*i)*.12+.1;
      dark=max(dark,(deepAt(q+way*t,k)-s-climb*t-.01)/(.03+.045*t));
    }
    lit=1.-clamp(dark,0.,1.);
  }
  vec3 tone=mix(deposit[0].rgb,deposit[1].rgb,crust*.55);
  // Old snow that the wind has pressed is greyer than what fell last.
  float old=smoothstep(.38,.62,smoothed(q*vec2(.047,.083)+17.)*.6+smoothed(q*.29+4.)*.4);
  float broad=smoothed(q*.37),fine=smoothed(q*2.3);
  tone*=mix(.9+.13*broad+.07*fine,.86+.12*broad+.06*fine-.09*old,relief);
  // Grit from the road lies in what the plough threw up.
  float soil=smoothstep(.12,.6,crust)*smoothstep(.42,.72,smoothed(q*1.3+3.)*.55+smoothed(q*5.1)*.45);
  tone=mix(tone,vec3(.23,.21,.19),.55*soil);
  float rough=deposit[0].a*(1.-.2*crust);
  if(deposit[1].a>0.&&px<.006){
    vec4 facet=textureLod(snowGrain,q/.31,0.);
    float glint=step(1.-deposit[1].a,facet.a)*(1.-smoothstep(.002,.006,px));
    rough=mix(rough,.16,glint);
    n=normalize(n+glint*.5*(facet.xyz*2.-1.));
  }
  vec3 normal=normalize(mat3(world)*n);
  lumenSurface(normal,tone,rough,0.,lit,ao,4.,0.);
  gl_FragColor=glimpse.a>0.?vec4(reflectedTone(tone,max(0.,dot(n,toSun))*lit,(.6+.4*normal.y)*ao),1.):vec4(0.);
}`

function grids(scene: Scene) {
  const mesh = new Mesh('Banks and drifts of snow', scene),
    { positions, indices } = gridCells()
  const data = new VertexData()
  data.positions = positions
  data.indices = indices
  data.applyToMesh(mesh)
  mesh.alwaysSelectAsActiveMesh = true
  mesh.isPickable = false
  mesh.doNotSyncBoundingInfo = true
  return mesh
}

// Undo the optical bend before indexing metre-based snow sheets. The
// observer can be many kilometres from the ship, including in flyby views.
export function bankEye(lens: Vector3, back: Matrix) {
  const drop = (lens.x*lens.x + lens.z*lens.z)/(2*RADIUS)
  return Vector3.TransformCoordinates(lens, back).addInPlaceFromFloats(back.m[4]*drop, back.m[5]*drop, back.m[6]*drop)
}

export class Drifts {
  readonly mesh: Mesh
  private readonly material: ShaderMaterial
  private readonly centre = Vector3.Zero()
  private ceiling = 0
  private readonly ground = new BankGround()
  constructor(scene: Scene, sheetsOf: () => SnowSheets | undefined) {
    this.mesh = grids(scene)
    this.material = new ShaderMaterial(
      'Banks and drifts of snow',
      scene,
      {
        vertexSource,
        fragmentSource,
      },
      {
        attributes: ['position'],
        uniforms: ['world', 'viewProjection', 'places', 'eyeAt', 'lensAt', 'toSun', 'pixel', 'glimpse', 'firstBank', 'portShare', 'gradeCount', 'grades', 'shaft', 'bankBend', 'deposit', 'nearTiles', 'wideTiles', 'snowShare', 'detailGrain'],
        samplers: ['nearBed', 'wideBed', 'snowGrain'],
      },
    )
    this.material.backFaceCulling = false
    this.material.onBindObservable.add(() => {
      const effect = this.material.getEffect()
      if (effect) sheetsOf()?.lend(effect)
    })
    this.material.setInt('firstBank', 0)
    this.mesh.material = this.material
    this.mesh.metadata = { snowReflection: this }
    this.mesh.setEnabled(false)
  }

  // Raw mesh coordinates are grid addresses. Only the shader knows where
  // they lie. Bound its five snapped squares in site space and transform
  // the box into the ship's cube frame once, before selecting any faces.
  reflect(origin: Vector3, pixels: number) {
    const world = this.mesh.computeWorldMatrix(true)
    const m = world.m
    const half = (across / 2 + 1) * finest * 2 ** (rings - 1)
    const up = (this.ceiling + sinks) / 2
    const c = Vector3.TransformCoordinates(this.centre, world)
    const range = Math.hypot(c.x,c.z)
    c.y -= range*range/(2*RADIUS)
    c.subtractInPlace(origin)
    const x = half * (Math.abs(m[0]) + Math.abs(m[8])) + up * Math.abs(m[4])
    const y = half * (Math.abs(m[1]) + Math.abs(m[9])) + up * Math.abs(m[5])
    const z = half * (Math.abs(m[2]) + Math.abs(m[10])) + up * Math.abs(m[6])
    const span = Math.hypot(x,z)
    const sag = span*(2*range + span)/(2*RADIUS)
    const mask = groundFaces(c.x-x, c.y-y-sag, c.z-z, c.x+x, c.y+y+sag, c.z+z)
    const first = bankStart(pixels, Math.abs(c.y) - y - sag)
    this.mesh.subMeshes[0].indexCount = bankCount(first)
    this.material.setInt('firstBank', first)
    return mask
  }

  endReflection() {
    this.mesh.subMeshes[0].indexCount = bankCount(0)
    this.material.setInt('firstBank', 0)
  }
  /** Before the scene is drawn. `site` carries the snow; without it there is none. */
  update(site: TransformNode | undefined, depth: number, matter: Deposit, sunward: Vector3, lens: Vector3, pixel: number, share: number, theme: PortTheme) {
    if (!site?.isEnabled() || depth <= 0.02) return void this.mesh.setEnabled(false)
    const back = Matrix.Invert(site.computeWorldMatrix(true)),
      eye = bankEye(lens, back)
    // The sheet at an upper landing pad is still useful up here, but
    // this mesh belongs to the ground at the foot of the terminal.
    if (Math.abs(eye.y) >= bankReach('wide')) return void this.mesh.setEnabled(false)
    // Include grid snapping, the bank shadow kernel and the fade margin.
    const reach = (across / 2 + 1) * finest * 2 ** (rings - 1) + 16
    if (!this.ground.place(theme, eye.x, eye.z, reach)) return void this.mesh.setEnabled(false)
    // Includes wind loads, plough banks, jet lips and the sheet's
    // hysteresis on depth changes. Keep a large margin above the pack.
    this.ceiling = 16 + depth * 24
    this.centre.set(eye.x, (this.ceiling - sinks) / 2, eye.z)
    if (this.mesh.parent !== site) this.mesh.parent = site
    this.mesh.setEnabled(true)
    this.material
      .setArray4('places', ringPlaces(eye.x, eye.y, eye.z))
      .setFloat('bankBend', 0.5 / RADIUS)
      .setInt('gradeCount', this.ground.count)
      .setArray4('grades', this.ground.sections)
      .setArray4('shaft', this.ground.shaft)
      .setVector3('eyeAt', eye)
      .setVector3('lensAt', lens)
      .setVector3('toSun', Vector3.TransformNormal(sunward, back).normalize())
      .setFloat('pixel', pixel)
      .setFloat('portShare', share)
      .setArray4('deposit', packDeposit(matter))
  }
  dispose() {
    this.material.dispose()
    this.mesh.dispose()
  }
}
