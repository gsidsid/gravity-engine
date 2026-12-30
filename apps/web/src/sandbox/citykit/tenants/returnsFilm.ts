import { Constants } from '@babylonjs/core/Engines/constants'
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { PortTheme } from '../../berths/reserve'
import { optics } from '../../urban/media/optics'
import type { Capital } from '../../urban/chart'
import { streetOutlook, type StreetOutlook } from './returnsOutlook'
import { paneBottom, type ReturnLight } from './returnsPlan'

// These sheets use the same altitude, curvature correction, optical depth
// and transparency order as the gallery curtains. The backing and all
// merchandise are real Works solids and continue to own the depth buffer.
const windowInputs = /* wgsl */ `
varying look: vec3f;
varying profile: vec3f;
varying pane: vec4f;
varying attenuation: f32;
#ifdef STREET_OUTLOOK
varying blockFace: vec4f;
varying streetBase: vec4f;
#endif
`

export const paneVertex = windowInputs + /* wgsl */ `
#ifdef STREET_OUTLOOK
attribute opposite: vec4f;
attribute pavement: vec4f;
#endif
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let v = uniforms.eye-input.position;
  vertexOutputs.position = uniforms.projection*inView(input.position);
  vertexOutputs.look = vec3f(dot(v.xz,vec2f(input.axis.z,-input.axis.x)),v.y,dot(v,input.axis));
  vertexOutputs.profile = input.uv;
  vertexOutputs.pane = input.spec;
  vertexOutputs.attenuation = visibilityAt(input.position)*(1.-smoothstep(51.,84.,length(v)));
#ifdef STREET_OUTLOOK
  vertexOutputs.blockFace = input.opposite;
  vertexOutputs.streetBase = input.pavement;
#endif
}
`

// A single opposing elevation and the sky supply the reflection. No
// secondary draw of the buildings behind the camera or screen readback.
export const paneFragment = windowInputs + /* wgsl */ `
fn grit(p: vec2f) -> f32 {
  var v = fract(p.xyx*vec3f(.1179,.1337,.1031));
  v += dot(v,v.yzx+19.19);
  return fract((v.x+v.y)*v.z);
}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let pane = input.pane;
  let q = input.profile.xy;
  let d = min(q,pane.xy-q);
  let edge = min(d.x,d.y);
  let span = fwidth(q);
  let px = clamp(max(span.x,span.y),.0002,.25);
  let detail = 1.-smoothstep(.009,.071,px);
  let ice = pane.z==1.;
  let dry = pane.z==2.;
  let night = uniforms.air.y;
  let origin = q-.5*pane.xy;
  let v = normalize(input.look);
  let n = normalize(vec3f(.0057*origin/(.481+dot(origin,origin)),1.));
  let ray = reflect(-v,n);
  let grazing = 1.-clamp(dot(n,v),.01,1.);
  let r = .042+.958*grazing*grazing*grazing*grazing*grazing;
  let reflectance = r*(1.+(1.-r)*(1.-r)*select(.54,.83,ice));
  let sky = mix(vec3f(.54,.66,.78),vec3f(.031,.046,.08),night);
  let road = mix(select(vec3f(.27,.28,.28),vec3f(.51,.57,.62),ice),vec3f(.036,.029,.026),night);
  var env = mix(road,sky,smoothstep(-.22,.31,ray.y));
#ifdef STREET_OUTLOOK
  let base = input.streetBase;
  let block = input.blockFace;
  let skew = base.z;
  let parallel = sqrt(max(.001,1.-skew*skew));
  let ahead = ray.z*parallel+ray.x*skew;
  let t = block.y/max(.058,ahead);
  let hit = vec2f(block.x,base.x)+t*vec2f(ray.x*parallel-ray.z*skew,ray.y);
  let blur = .69*fwidth(hit)+(.044+.0046*min(t,126.));
  let margin = min(hit.y-base.y,block.w-hit.y);
  let facing = smoothstep(.058,.21,ahead)*step(1.5,base.w)*step(.1,block.z);
  let mask = facing*smoothstep(-blur.x,blur.x,block.z-abs(hit.x))*smoothstep(-blur.y,blur.y,margin);
  if (mask>.001) {
    let cell = vec2f(hit.x+block.z,hit.y-base.y)/vec2f(3.87,3.54);
    let window = abs(fract(cell)-.5);
    let bank = (1.-smoothstep(.27,.34,window.x))*(1.-smoothstep(.16,.24,window.y));
    let resolve = 1.-smoothstep(.43,1.36,max(blur.x,blur.y));
    let lit = smoothstep(.49,.85,grit(floor(cell)));
    let day = road*.63+sky*(.12+.18*lit)*bank;
    let dusk = vec3f(.02,.021,.032)+vec3f(.21,.154,.093)*lit*bank;
    env = mix(env,mix(road*.64,mix(day,dusk,night),resolve),mask);
  }
#endif
  let rim = 1.-smoothstep(.008,.033+px,edge);
  var dirt = .052+.45*rim;
  if (detail>0.) {
    let streak = grit(floor((q+input.profile.z)*vec2f(42.,.51)));
    let dust = (.08+.14*streak)*(1.-smoothstep(.01,.25,edge));
    dirt += detail*dust*select(.65,1.,dry);
  }
  let veil = select(select(vec3f(.246,.312,.292),vec3f(.371,.259,.169),dry),vec3f(.448,.511,.527),ice);
  let shield = (1.-reflectance)*dirt;
  let opacity = reflectance+shield;
  let light = env*reflectance+veil*shield*(1.-.75*night);
  fragmentOutputs.color = vec4f(light/max(.001,opacity),opacity*input.attenuation*smoothstep(.005,.11,v.z));
}
`

export type Collector={
  begin():void
  set(panel: ReturnLight,x:number,y:number,z:number,c:number,s:number):void
}
type Seat={panel:ReturnLight,x:number,y:number,z:number,c:number,s:number}

// Four vertices per clear leaf. The mirrored shop basis is identical to
// workbench.bench(g,...,[0,0,-1]). Do not rotate the actual glass twice.
export function packLights(seats:readonly Seat[],n:number,theme:PortTheme,survey?:StreetOutlook) {
  let quads=0
  for(let i=0;i<n;i++)quads+=seats[i].panel.bars.length-1
  const p=new Float32Array(quads*12),axis=new Float32Array(quads*12)
  const uv=new Float32Array(quads*12),spec=new Float32Array(quads*16)
  // The survey is one immutable range per batch. Keep the optical sheet
  // contract intact for legacy windows and the uncharted standalone lens.
  const opposite=survey?new Float32Array(quads*16):undefined
  const pavement=survey?new Float32Array(quads*16):undefined
  const index=new Uint32Array(quads*6)
  const climate=theme==='ice'?1:theme==='badlands'?2:0
  let j=0
  for(let i=0;i<n;i++){
    const {x,y,z,c,s,panel:{glass,span,bars,head,name}}=seats[i]
    const wall=survey?.(seats[i])
    const kind=seats[i].panel.display
    const stock=kind==='warm'?6:kind==='work'?7:kind==='ribbed'?8:seats[i].panel.reed?5:0
    for(let b=1;b<bars.length;b++){
      const left=span*(bars[b-1]-.5)+.019,right=span*(bars[b]-.5)-.019
      const bottom=paneBottom(seats[i].panel,b-1)
      const w=right-left,h=head-bottom-.024
      const ticket=(Math.floor(x*2+z*3+b*7)%23)/23
      for(let k=0;k<4;k++){
        const a=k===1||k===2?w:0,m=k<2?0:h
        const u=-(left+a),v=glass
        p.set([x+c*u+s*v,y+bottom+m,z-s*u+c*v],(j+k)*3)
        axis.set([-s,0,-c],(j+k)*3)
        uv.set([a,m,ticket],(j+k)*3)
        if(wall&&opposite&&pavement){
          const along=left+a
          opposite.set([wall.u+along*wall.cos,wall.d-along*wall.sin,wall.width,wall.rise],(j+k)*4)
          pavement.set([bottom+m,wall.base,wall.sin,wall.inward?-2:2],(j+k)*4)
        }
        spec.set([w,h,climate,stock|| (name==='BROTH'&&climate===1&&b===1?2:+(name==='BATHS'))],(j+k)*4)
      }
      index.set([j,j+2,j+1,j,j+3,j+2],j*1.5)
      j+=4
    }
  }
  return {p,axis,uv,spec,index,opposite,pavement}
}

export function returnPanes(root:TransformNode,theme:PortTheme,city?:Capital,stakes?:Float32Array|((i:number)=>boolean)) {
  const survey=city?streetOutlook(city,stakes):undefined
  const scene=root.getScene(),air=new Vector4(),focus=new Vector3()
  const seats:Seat[]=[]
  let mesh:Mesh|undefined,mat:ReturnType<typeof optics>|undefined
  let n=0,old=0,dirty=false
  function begin(){n=0;dirty=false}
  function set(panel: ReturnLight,x:number,y:number,z:number,c:number,s:number) {
    const seat=seats[n]
    if(!seat||seat.panel!==panel||seat.x!==x||seat.z!==z||seat.y!==y||seat.c!==c||seat.s!==s){
      seats[n]={panel,x,y,z,c,s}
      dirty=true
    }
    n++
  }
  function publish(){
    if(!dirty&&n===old)return
    old=n
    if(!n){mesh?.setEnabled(false);return}
    if(!mesh){
      // Uncharted installations compile the original four-attribute program.
      const mode=survey?'#define STREET_OUTLOOK\n':''
      mat=optics(scene,'City • counter glass',mode+paneVertex,mode+paneFragment)
      if(survey)mat.options.attributes.push('opposite','pavement')
      mat.alphaMode=Constants.ALPHA_COMBINE
      mesh=new Mesh('City • return hatches',scene)
      mesh.metadata={city:true,skipRadiance:true}
      mesh.isPickable=false
      mesh.material=mat
      mesh.parent=root
    }
    const {p,axis,uv,spec,index,opposite,pavement}=packLights(seats,n,theme,survey)
    mesh.setEnabled(true)
    // A street typically shows one or two cases. Only replace immutable
    // buffers when survey membership changes, never on idle animation.
    mesh.setVerticesData('position',p,false,3)
    mesh.setVerticesData('axis',axis,false,3)
    mesh.setVerticesData('uv',uv,false,3)
    mesh.setVerticesData('spec',spec,false,4)
    if(opposite&&pavement){
      mesh.setVerticesData('opposite',opposite,false,4)
      mesh.setVerticesData('pavement',pavement,false,4)
    }
    mesh.setIndices(index)
  }
  function update(eye:{x:number;y:number;z:number},sun:number){
    if(!old||!mat)return
    const night=Math.max(0,Math.min(1,(.19-sun)/.27))
    air.set(0,night,scene.fogMode?scene.fogDensity:0,1)
    mat.setVector3('eye',focus.set(eye.x,eye.y,eye.z)).setVector4('air',air)
  }
  function dispose(){mesh?.dispose();mat?.dispose()}
  return {begin,set,publish,update,dispose,nearby:survey?.nearby}
}
