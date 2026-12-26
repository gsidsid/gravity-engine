import '@babylonjs/core/Engines/Extensions/engine.renderTarget'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import { surfaceOutputs } from './glsl'
import { sheets } from './ledger'
import { packDeposit, type Deposit } from './matter'
import { snowNoise, snowRead, type SnowSheets } from './snow'
import { gridCells, ringPlaces, rings, sinks } from './rings'

// Snow deep enough to stand out is ground of its own: a mesh around the lens
// that rises where the snow sheets say so. Banks and drifts then hide what is
// behind them, throw shadows and show a silhouette. Where the snow is thinner
// than `sinks` the mesh runs below the ground, and the weather stage draws the
// last centimetres as a relief on whatever lies there.
//
// Five square grids lie inside each other, each with cells twice as wide as
// the one before. Near its rim a grid takes the shape of the next one, so no
// gap opens between them.

const reading = String.raw`
uniform vec4 places[${rings}];  // origin x and z, cell, half width, all in metres
uniform vec3 eyeAt;
const float NEAR=${(sheets.near.size * sheets.near.texel).toFixed(1)},WIDE=${(sheets.wide.size * sheets.wide.texel).toFixed(1)};
const float NEARPIECE=${(sheets.near.piece * sheets.near.texel).toFixed(1)},WIDEPIECE=${(sheets.wide.piece * sheets.wide.texel).toFixed(1)};
bool holdsNear(vec2 p){
  ivec2 t=ivec2(floor(p/${sheets.near.texel}))&${sheets.near.size - 1};
  return abs(texelFetch(nearBed,t,0).b-pieceCode(floor(p/NEARPIECE)))<.5;
}
bool holdsWide(vec2 p){
  ivec2 t=ivec2(floor(p/${sheets.wide.texel}))&${sheets.wide.size - 1};
  return abs(texelFetch(wideBed,t,0).b-pieceCode(floor(p/WIDEPIECE)))<.5;
}
// Share of the fine sheet at a place: none where it holds other ground.
float fineness(vec2 p){
  vec2 d=abs(p-eyeAt.xz);
  float k=1.-smoothstep(34.,46.,max(d.x,d.y));
  return k>0.&&holdsNear(p)?k:0.;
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
` +
  snowNoise +
  `uniform highp sampler2D nearBed,wideBed;
` +
  reading +
  String.raw`
void main(){
  vec4 grid=places[int(position.z)];
  cellOf=grid.z;
  vec2 p=grid.xy+position.xy*grid.z,d=abs(p-eyeAt.xz)/grid.w;
  float turn=smoothstep(.72,.92,max(d.x,d.y));
  p-=mod(position.xy,2.)*grid.z*turn;
  float k=fineness(p),deep=0.;
  if(k<1.&&holdsWide(p))deep=textureLod(wideBed,p/WIDE,0.).a;
  if(k>0.)deep=mix(deep,textureLod(nearBed,p/NEAR,0.).a,k);
  float y=deep-${sinks.toFixed(3)};
  site=vec3(p.x,y,p.y);
  vec4 at=world*vec4(site,1.);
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
  surfaceOutputs +
  reading +
  String.raw`
float deepAt(vec2 p,float k){
  float deep=k<1.?textureLod(wideBed,p/WIDE,0.).a:0.;
  return k>0.?mix(deep,textureLod(nearBed,p/NEAR,0.).a,k):deep;
}
void main(){
  vec2 q=site.xz;
  // A finer grid has the word inside its own square.
  for(int i=0;i<${rings - 1};i++){
    vec4 g=places[i];
    vec2 d=abs(q-g.xy);
    if(max(d.x,d.y)<g.w-.001&&g.z<cellOf-.001)discard;
  }
  float px=length(away)*pixel,k=fineness(q);
  float cell_=mix(${sheets.wide.texel.toFixed(3)},${sheets.near.texel.toFixed(4)},step(.5,k));
  float e=max(cell_*.9,px);
  float s=deepAt(q,k);
  // Each pixel decides where the mesh ends. Its cells would show as steps. A
  // narrow pit in a high bank stays closed, or one would look through the bank.
  if(s<${(sinks - 0.03).toFixed(3)}&&site.y<.08)discard;
  float a=deepAt(q+vec2(e,0.),k),b=deepAt(q-vec2(e,0.),k),c=deepAt(q+vec2(0.,e),k),d=deepAt(q-vec2(0.,e),k);
  vec2 dip=vec2(a-b,c-d)/(2.*e);
  float crust=mix(textureLod(wideBed,q/WIDE,0.).g,textureLod(nearBed,q/NEAR,0.).g,k);
  // Lumps from a fist to a stride, more in what a plough has thrown.
  float f=max(.02,px*1.2),lumps=(1.-smoothstep(.03,.3,px))*(.10+.22*crust);
  vec2 lump=vec2(clodAt(q+vec2(f,0.),px)-clodAt(q-vec2(f,0.),px),clodAt(q+vec2(0.,f),px)-clodAt(q-vec2(0.,f),px))/(2.*f)*lumps;
  lump/=max(1.,length(lump)/1.2);
  vec4 grit=grainAt(q,px);
  float rough_=(1.-smoothstep(.012,.09,px))*deposit[2].z;
  vec3 n=normalize(vec3(-dip-lump-grit.rg*rough_,1.).xzy);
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
  tone*=.86+.12*smoothed(q*.37)+.06*smoothed(q*2.3)-.09*old;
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
  lumenSurface(normalize(mat3(world)*n),tone,rough,0.,lit,ao,4.,0.);
  gl_FragColor=vec4(0.);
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

export class Drifts {
  readonly mesh: Mesh
  private readonly material: ShaderMaterial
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
        uniforms: ['world', 'viewProjection', 'places', 'eyeAt', 'lensAt', 'toSun', 'pixel', 'deposit'],
        samplers: ['nearBed', 'wideBed', 'snowGrain'],
      },
    )
    this.material.backFaceCulling = false
    this.material.onBindObservable.add(() => {
      const effect = this.material.getEffect()
      if (effect) sheetsOf()?.lend(effect)
    })
    this.mesh.material = this.material
    this.mesh.setEnabled(false)
  }
  /** Before the scene is drawn. `site` carries the snow; without it there is none. */
  update(site: TransformNode | undefined, depth: number, matter: Deposit, sunward: Vector3, lens: Vector3, pixel: number) {
    if (!site?.isEnabled() || depth <= 0.02) return void this.mesh.setEnabled(false)
    this.mesh.setEnabled(true)
    if (this.mesh.parent !== site) this.mesh.parent = site
    const back = Matrix.Invert(site.computeWorldMatrix(true)),
      eye = Vector3.TransformCoordinates(lens, back)
    this.material
      .setArray4('places', ringPlaces(eye.x, eye.y, eye.z))
      .setVector3('eyeAt', eye)
      .setVector3('lensAt', lens)
      .setVector3('toSun', Vector3.TransformNormal(sunward, back).normalize())
      .setFloat('pixel', pixel)
      .setArray4('deposit', packDeposit(matter))
  }
  dispose() {
    this.material.dispose()
    this.mesh.dispose()
  }
}
