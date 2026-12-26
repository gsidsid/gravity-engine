import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { skinOf, skinParts } from '../simulation/airframe'
import { markLimit, type Scars } from '../simulation/scars'
import type { Hardware } from '../simulation/schema'
import type { HullShape } from './shape'

// Damage on the skin of the ship. The condition of a part wears the patches of
// skin around it, soot lies where they got hot, and marks sit where the hull
// struck something. Nothing here knows the shape of the ship.

const patches = skinParts.length
export const scarUniforms = ['scarOn', 'scarAt', 'scarFace', 'scarHow', 'scarMark', 'scarHot']

export const scarVertex = `
uniform float scarOn;
uniform vec4 scarAt[${patches}],scarFace[${patches}];
uniform vec2 scarHow[${patches}];
varying vec2 vScar;
vec2 scarNear(vec3 at,vec3 face){
  if(scarOn<.5)return vec2(0.);
  vec2 sum=vec2(0.);float all=1e-9;
  for(int i=0;i<${patches};i++){
    vec3 d=(at-scarAt[i].xyz)*scarAt[i].w;
    float turned=max(0.,dot(face,scarFace[i].xyz)),far=1.+dot(d,d);
    float w=(.06+turned*turned)/(far*far*far);
    sum+=scarHow[i]*w;all+=w;
  }
  return sum/all;
}`

// Needs the noise of light/wear.
export const scarFragment = `
uniform float scarOn;
uniform vec4 scarMark[${markLimit}];
uniform float scarHot;
varying vec2 vScar;
/** dent, soot and bare 0 to 1, open where the skin is gone, hot the glow of fresh edges. */
struct Scar{float dent;float soot;float bare;float open;float rim;float hot;vec3 bump;};
Scar scarOf(vec3 at){
  Scar s=Scar(0.,0.,0.,0.,0.,0.,vec3(0.));
  if(scarOn<.5)return s;
  float worn=clamp(vScar.x,0.,1.);
  float broad=wearNoise(at*.9+3.),mid=wearNoise(at*3.1),fine=wearNoise(at*11.);
  float grain=smoothstep(.16,.84,broad*.4+mid*.35+fine*.25),hit=0.,smut=0.;
  for(int i=0;i<${markLimit};i++){
    vec4 mark=scarMark[i];
    if(mark.w<=0.)break;
    vec3 q=(at-mark.xyz)/mark.w;
    float r=length(q);
    if(r>3.2)continue;
    float rays=wearNoise(normalize(q+1e-4)*6.+mark.xyz);
    hit=max(hit,1.-smoothstep(.25,1.05,r+(grain-.5)*.8));
    smut=max(smut,1.-smoothstep(.5,2.7,r+(rays-.5)*1.5+(mid-.5)*.6));
    s.bump-=q*1.5*exp(-1.8*r*r)*(.5+mid);
  }
  float cover=smoothstep(.45,1.,worn)*.62+hit*.9;
  s.open=grain<cover?1.:0.;
  s.rim=cover>.001?1.-smoothstep(0.,.085,abs(grain-cover)):0.;
  s.dent=clamp(worn*1.3+hit,0.,1.5);
  s.bare=max(smoothstep(1.02-worn*.8,1.1-worn*.8,fine*.38+grain*.62+hit*.3+worn*.12)*step(.02,worn),s.rim);
  // Soot spreads in clouds, and still lets paint through when half of it burnt.
  float burn=vScar.y*(.45+.55*smoothstep(.75-vScar.y*.75,1.15-vScar.y*.75,mid*.45+broad*.4+fine*.15));
  s.soot=clamp(max(max(burn,smut*.85),max(s.rim*.5,smoothstep(.55,1.,worn)*(.3+.45*mid))),0.,1.);
  s.hot=scarHot*hit*(.25+.75*s.rim)*(.55+.7*fine);
  return s;
}
vec3 scarGlow(Scar s){return vec3(1.,.2,.03)*s.hot*s.hot*1.7+vec3(1.,.5,.16)*pow(s.hot,5.)*2.6;}
/** Frames and stringers a hand's breadth behind a hole. look points to the eye. */
vec3 scarFrame(vec3 at,vec3 face,vec3 look){
  vec3 k=at-look*(.16/max(.3,dot(look,face)));
  vec2 rib=abs(fract(vec2(k.x*1.9,(k.y+k.z)*2.6))-.5);
  return mix(vec3(.012,.011,.01),vec3(.15,.145,.12),smoothstep(.36,.4,max(rib.x,rib.y)))*(.6+.8*wearNoise(k*9.));
}`

/** What the outside of the ship shows. Undefined for a ship as built. */
export type Wounds = { hardware?: Hardware; scars?: Scars }

export function createScars(material: ShaderMaterial) {
  const how = new Array<number>(patches * 2).fill(0),
    marks = new Array<number>(markLimit * 4).fill(0)
  let struck = false,
    heat = 0
  material.setFloat('scarOn', 0).setFloat('scarHot', 0)
  material.setArray2('scarHow', how).setArray4('scarMark', marks)
  function place(hull?: HullShape) {
    const skin = skinOf(hull)
    material.setArray4(
      'scarAt',
      skin.flatMap((p) => [...p.offset_m, 1 / Math.max(0.8, Math.sqrt(p.area_m2))]),
    )
    material.setArray4(
      'scarFace',
      skin.flatMap((p) => [...p.normal, 0]),
    )
  }
  place()
  return {
    /** Follow a hull that was redrawn. */
    place,
    /** `dt` in seconds on the clock of the viewer, since a crash stops the one of the flight. */
    update(dt: number, wounds?: Wounds) {
      const { hardware, scars } = wounds ?? {}
      const count = scars?.marks.length ?? 0
      let any = count > 0
      skinParts.forEach((part, i) => {
        how[2 * i] = 1 - (hardware?.[part].integrity ?? 1)
        how[2 * i + 1] = scars?.soot[i] ?? 0
        any ||= how[2 * i] > 1e-4 || how[2 * i + 1] > 1e-3
      })
      heat = count ? (struck ? heat : 1) * Math.exp(-dt / 5) : 0
      struck = count > 0
      marks.fill(0)
      scars?.marks.forEach((m, i) => marks.splice(4 * i, 4, ...m.at_m, m.size_m))
      material.setFloat('scarOn', any ? 1 : 0)
      if (!any) return
      material.setFloat('scarHot', heat).setArray2('scarHow', how).setArray4('scarMark', marks)
    },
  }
}
