import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { partsOf } from '../simulation/airframe'
import type { Hardware, Triple } from '../simulation/schema'
import type { HullShape } from './shape'

// Damage on the skin of the ship. Every place takes the condition of the part that
// it belongs to, most on the side that the harm came from, and marks sit where the
// hull struck something. What that does to sheets and blocks is up to light/plating.
// Nothing here knows the shape of the ship.

const partLimit = 24,
  markLimit = 8
export const scarUniforms = ['scarCount', 'scarLow', 'scarHigh', 'scarFrom', 'scarMark', 'scarHot']

// Needs the noise of light/wear.
export const scarFragment = `
uniform float scarCount,scarHot;
// Box of each part with its damage and soot, and the side they came from.
uniform vec4 scarLow[${partLimit}],scarHigh[${partLimit}];
uniform vec3 scarFrom[${partLimit}];
uniform vec4 scarMark[${markLimit}];
/** Strength lost, nearness of a blow, soot, and the push of a blow on the skin. */
struct Scar{float damage;float hit;float soot;vec3 bump;};
Scar scarOf(vec3 at,vec3 face){
  Scar s=Scar(0.,0.,0.,vec3(0.));
  if(scarCount<.5)return s;
  float all=1e-9;
  for(int i=0;i<${partLimit};i++){
    if(float(i)>=scarCount)break;
    vec3 d=max(max(scarLow[i].xyz-at,at-scarHigh[i].xyz),0.);
    float w=1./(.03+dot(d,d));w*=w;
    // A part with little strength left shows it on all sides.
    float side=.4+.6*smoothstep(-.5,.7,dot(face,scarFrom[i]));
    vec2 own=vec2(scarLow[i].w,scarHigh[i].w);
    own*=mix(vec2(side),vec2(1.),own*own*own);
    s.damage+=own.x*w;s.soot+=own.y*w;all+=w;
  }
  s.damage/=all;s.soot/=all;
  for(int i=0;i<${markLimit};i++){
    vec4 mark=scarMark[i];
    if(mark.w<=0.)break;
    vec3 q=(at-mark.xyz)/mark.w;
    float r=length(q);
    if(r>3.2)continue;
    float rays=wearNoise(normalize(q+1e-4)*6.+mark.xyz),mid=wearNoise(at*3.1);
    s.hit=max(s.hit,1.-smoothstep(.2,1.25,r+(mid-.5)*.5));
    s.soot=max(s.soot,.9*(1.-smoothstep(.4,2.7,r+(rays-.5)*1.5+(mid-.5)*.6)));
    s.bump-=q*1.3*exp(-1.8*r*r)*(.5+mid);
  }
  return s;
}
/** Fresh edges glow for a while. */
vec3 scarGlow(float heat){return vec3(1.,.2,.03)*heat*heat*1.7+vec3(1.,.5,.16)*pow(heat,5.)*2.6;}`

/** What the outside of the ship shows. Undefined for a ship as built. */
export type Wounds = { hardware?: Pick<Hardware, 'parts' | 'marks'> }

export function createScars(material: ShaderMaterial) {
  const low = new Array<number>(partLimit * 4).fill(0),
    high = new Array<number>(partLimit * 4).fill(0),
    from = new Array<number>(partLimit * 3).fill(0),
    marks = new Array<number>(markLimit * 4).fill(0)
  let struck = false,
    heat = 0
  function send() {
    material.setArray4('scarLow', low).setArray4('scarHigh', high)
    material.setArray3('scarFrom', from).setArray4('scarMark', marks)
  }
  function place(hull?: HullShape) {
    partsOf(hull).forEach(({ points_m }, i) => {
      for (let k = 0; k < 3; k++) {
        low[4 * i + k] = Math.min(...points_m.map((p) => p[k]))
        high[4 * i + k] = Math.max(...points_m.map((p) => p[k]))
      }
    })
    send()
  }
  material.setFloat('scarCount', 0).setFloat('scarHot', 0)
  place()
  return {
    /** Follow a hull that was redrawn. */
    place,
    /** `dt` in seconds on the clock of the viewer, since a crash stops the one of the flight. */
    update(dt: number, wounds?: Wounds) {
      const { parts = [], marks: hits = [] } = wounds?.hardware ?? {}
      heat = hits.length ? (struck ? heat : 1) * Math.exp(-dt / 5) : 0
      struck = hits.length > 0
      const harmed = hits.length > 0 || parts.some((p) => p.damage > 0 || p.soot > 0)
      material.setFloat('scarCount', harmed ? parts.length : 0).setFloat('scarHot', heat)
      if (!harmed) return
      parts.forEach((p, i) => {
        low[4 * i + 3] = p.damage
        high[4 * i + 3] = p.soot
        const length = Math.hypot(...p.from)
        from.splice(3 * i, 3, ...(p.from.map((v) => (length > 0.01 ? v / length : 0)) as Triple))
      })
      marks.fill(0)
      hits.forEach((m, i) => marks.splice(4 * i, 4, ...m.at_m, m.size_m))
      send()
    },
  }
}
