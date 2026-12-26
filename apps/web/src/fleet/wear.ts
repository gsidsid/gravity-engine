/** Damage on the surface of a ship. One material draws every ship and piece of a design at
 * once: each has a row in a texture that says which parts it has and what happened to them. */
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import type { Scene } from '@babylonjs/core/scene'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'

export const MARKS = 16
/** Texels in a row: one for each part, then two for each mark. */
export const width = (parts: number) => parts + 2 * MARKS

// Part: damage, char, warmth, and 0 if it is gone or 1 plus 1 if its front end is
// torn open plus 2 if its rear end is.
// Mark: place and size, then its outward normal and how hot it still is.
const both = `
uniform highp sampler2D wearRows;
float wearHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float wearNoise(vec3 x){
  vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(wearHash(i),wearHash(i+vec3(1.,0.,0.)),f.x),
    mix(wearHash(i+vec3(0.,1.,0.)),wearHash(i+vec3(1.,1.,0.)),f.x),f.y),
    mix(mix(wearHash(i+vec3(0.,0.,1.)),wearHash(i+vec3(1.,0.,1.)),f.x),
    mix(wearHash(i+vec3(0.,1.,1.)),wearHash(i+vec3(1.)),f.x),f.y),f.z);
}
vec4 wearTexel(int x,float row){return texelFetch(wearRows,ivec2(x,int(row+.5)),0);}
`
const vertex = `
attribute vec4 wearPart;
attribute float wearRow;
varying vec3 vWearAt;
varying vec4 vWearPart;
varying vec4 vWear;
varying float vWearRow;
${both}`
const place = `
vWearAt=position;
vWearPart=wearPart;
vWearRow=wearRow;
vWear=wearTexel(int(wearPart.x+.5),wearRow);
if(vWear.w<.5){positionUpdated=vec3(0.);}
else if(wearPart.w>0.&&vWear.x>.01){
  int marksAt=textureSize(wearRows,0).x-${2 * MARKS};
  float buckle=wearNoise(position*1.3+7.)*.65+wearNoise(position*3.7)*.35;
  float deep=vWear.x*wearPart.w*.62*buckle;
  for(int i=0;i<${MARKS};i++){
    vec4 mark=wearTexel(marksAt+2*i,wearRow);
    if(mark.w<=0.)break;
    float r=length(position-mark.xyz)/mark.w;
    deep+=mark.w*.3*exp(-2.2*r*r);
  }
  positionUpdated-=normal*min(deep,wearPart.w*.8);
}
`
const fragment = `
varying vec3 vWearAt;
varying vec4 vWearPart;
varying vec4 vWear;
varying float vWearRow;
vec3 wearGlow;
${both}`
const surface = `
wearGlow=vec3(0.);
{
  vec3 p=vWearAt;
  float worn=clamp(vWear.x,0.,1.),black=vWear.y;
  float kind=floor(vWearPart.y+1e-4);
  bool frame=kind>8.5;
  bool inside=!frame&&dot(vNormalW,viewDirectionW)<0.;
  float broad=wearNoise(p*.9+3.),mid=wearNoise(p*3.1),fine=wearNoise(p*11.),grit=wearNoise(p*37.);
  float grain=smoothstep(.16,.84,broad*.4+mid*.35+fine*.25);
  float hit=0.,soot=0.,hot=0.;
  int marksAt=textureSize(wearRows,0).x-${2 * MARKS};
  if(worn>0.||black>0.)for(int i=0;i<${MARKS};i++){
    vec4 mark=wearTexel(marksAt+2*i,vWearRow);
    if(mark.w<=0.)break;
    vec4 how=wearTexel(marksAt+2*i+1,vWearRow);
    vec3 q=p-mark.xyz;
    float r=length(q)/mark.w;
    if(r>3.2)continue;
    float rays=wearNoise(normalize(q+1e-4)*6.+mark.xyz);
    float core=1.-smoothstep(.25,1.05,r+(grain-.5)*.8);
    hit=max(hit,core);
    soot=max(soot,1.-smoothstep(.5,2.7,r+(rays-.5)*1.5+(mid-.5)*.6));
    hot=max(hot,how.w*(1.-smoothstep(.2,1.5,r+(fine-.5)*.7)));
  }
  float torn=floor(vWear.w-.5);
  float tornFront=mod(torn,2.),tornBack=step(1.5,torn);
  float edge=max(tornFront*smoothstep(-.1,1.,vWearPart.z),tornBack*smoothstep(-.1,1.,-vWearPart.z));
  float cover=smoothstep(.45,1.,worn)*.62+hit*smoothstep(.12,.75,worn)*.95;
  bool wall=kind>4.5&&!frame;
  cover=max(cover,wall?edge*.42:edge*edge*1.02);
  float rim=0.;
  if(!frame){
    if(grain<cover)discard;
    rim=cover>.001?1.-smoothstep(0.,.085,grain-cover):0.;
  }
  vec3 paint=vec3(.62,.64,.66);
  if(kind>.5)paint=vec3(.66,.17,.055);
  if(kind>1.5)paint=vec3(.085,.095,.11);
  if(kind>2.5)paint=vec3(.012,.02,.03);
  if(kind>3.5)paint=vec3(.07,.2,.34);
  if(wall)paint=vec3(.16,.17,.12)*(.8+.4*step(.5,fract((p.x+p.y+p.z)*1.7)));
  if(frame){
    vec2 rib=abs(fract(vec2(p.x*2.2,(p.y+p.z)*2.2))-.5);
    paint=mix(vec3(.03),vec3(.12,.115,.1),step(.38,max(rib.x,rib.y)));
  }
  // Plates and their joints.
  vec2 plate=vec2((vWearPart.y-kind)*18.,vWearPart.z*.5+.5);
  if(!frame&&!wall){
    float shade=wearHash(floor(vec3(plate.x,vWearPart.x,kind)));
    vec2 f=fract(plate);
    vec2 w=max(fwidth(plate),1e-5);
    vec2 joint=min(f,1.-f)/w;
    float line=1.-smoothstep(.4,1.4,min(joint.x*step(w.x,.2)+9.*step(.2,w.x),joint.y));
    paint*=.92+.14*shade;
    paint*=1.-.38*line;
    paint*=.93+.1*fine;
  }
  float lift=0.;
  if(inside){
    normalW=-normalW;
    float ribs=smoothstep(.38,.46,abs(fract(p.x*1.6)-.5));
    paint=mix(vec3(.045,.043,.04),vec3(.11,.1,.085),ribs);
  } else if(!frame){
    // Paint chips off first, where dents fold it, and along the edges of holes.
    float bare=smoothstep(1.02-worn*.8,1.1-worn*.8,fine*.38+grain*.62+hit*.3+worn*.12);
    bare=max(bare*step(.02,worn),rim);
    paint=mix(paint,vec3(.34,.33,.32)*(.6+.6*grit),bare);
    lift=(worn*(grain*.16+fine*.035)-hit*.07-bare*.012)*step(.005,worn);
  }
  float burn=smoothstep(1.02-black*1.2,1.3-black*1.2,mid*.45+broad*.4+fine*.15+.2)*step(.01,black);
  float dirt=max(max(burn*.95,soot*.86),smoothstep(.55,1.,worn)*(.35+.5*mid));
  dirt=max(dirt,max(rim*.55,edge*(.45+.75*mid)*(.6+.6*broad)));
  dirt=min(dirt,1.);
  paint=mix(paint,vec3(.014,.012,.011)*(.7+.7*grit),dirt);
  surfaceAlbedo=paint;
  vec3 px=dFdx(vPositionW),py=dFdy(vPositionW);
  float hx=dFdx(lift),hy=dFdy(lift);
  vec3 a=cross(py,normalW),b=cross(normalW,px);
  float area=dot(px,a);
  vec3 tilt=sign(area)*(hx*a+hy*b);
  vec3 bent=abs(area)*normalW-tilt;
  if(worn>.005&&dot(bent,bent)>1e-20)normalW=normalize(bent);
  // A torn piece is hot along its edge, a ship near its limit all over.
  float warm=torn>.5?edge*edge*edge*(.25+.75*rim):.5+.5*mid;
  float heat=max(hot*(.25+.75*rim+.3*hit),vWear.z*warm);
  wearGlow=(vec3(1.,.2,.03)*heat*heat*1.7+vec3(1.,.5,.16)*pow(heat,5.)*2.6)*(.55+.7*fine);
}
`

export class Wear extends MaterialPluginBase {
  rows?: BaseTexture
  constructor(material: PBRMaterial) {
    super(material, 'Wear', 140, undefined, true, true)
  }
  override getClassName() {
    return 'Wear'
  }
  override isReadyForSubMesh() {
    return !!this.rows?.isReady()
  }
  override getSamplers(names: string[]) {
    names.push('wearRows')
  }
  override getAttributes(names: string[], _scene: Scene, _mesh: AbstractMesh) {
    names.push('wearPart', 'wearRow')
  }
  override bindForSubMesh(_: UniformBuffer, _scene: Scene, _engine: AbstractEngine, sub: SubMesh) {
    if (this.rows) sub.effect?.setTexture('wearRows', this.rows)
  }
  override getCustomCode(stage: string): Record<string, string> {
    if (stage === 'vertex')
      return { CUSTOM_VERTEX_DEFINITIONS: vertex, CUSTOM_VERTEX_UPDATE_POSITION: place }
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: fragment,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: surface,
      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: 'finalEmissive+=wearGlow;',
    }
  }
}
