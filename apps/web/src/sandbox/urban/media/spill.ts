import { projectorTiming } from '../../citykit/companies/transmission'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import type { Projector } from '../../citykit/projectors/survey'
import type { Capital } from '../chart'

// One vertically extended emitter per plaza. The light belongs to this
// capital, not to the current camera or the last city to finish loading.
const order=['serevin','tenrib','vaulsh'] as const
const names=['projectionA','projectionB','projectionC']
type Source=[number,number,number,number]
const register=new WeakMap<Capital,Source[]>()

export function emit(city:Capital,sites:readonly Projector[]){
  const pools=order.map((id):Source=>{
    const site=sites.find(s=>s.id===id)
    if(!site)return [0,0,0,0]
    const {x,y,z,width,height}=site
    return [x,y+.51*height,z,1/(.94*height+.824*width)]
  })
  register.set(city,pools)
  return ()=>{if(register.get(city)===pools)register.delete(city)}
}

export function bindSpill(city:Capital,ubo:UniformBuffer){
  const sources=register.get(city)
  for(let i=0;i<names.length;i++){
    if(!sources)ubo.updateFloat4(names[i],0,0,0,0)
    else {
      const [x,y,z,r]=sources[i]
      ubo.updateFloat4(names[i],x,y,z,r)
    }
  }
}

// Horizontal cutoff first. Outside the three light wells there is no
// specular evaluation, pulse, colour conversion or additional sampling.
// The closest point on the vertical image gives the wall-facing term.
// A soft ribbon collects in the glazing where that image is reflected.
export const spillDefinitions=String.raw`
#ifdef CITY_COVER
${projectorTiming}
vec3 projectionPool(vec4 source,vec3 hue,float phase,vec3 p,vec3 n,vec3 v){
  vec3 q=(source.xyz-p)*source.w;
  float r=dot(q.xz,q.xz);
  if(source.w<=0.||r>=1.)return vec3(0.);
  float wave=exhibit(phase,portTime);
  q.y+=.033*(wave-.5);
  q.y-=clamp(q.y,-.143,.143)*.73;
  r+=q.y*q.y;
  if(r>=1.)return vec3(0.);
  vec3 l=q*inversesqrt(.00001+r);
  float incidence=clamp(dot(l,n)*.84+.16,0.,1.);
  vec3 ray=reflect(-v,n);
  ray.y*=.56;
  vec3 d=ray-l*vec3(1.,.56,1.);
  float sheen=1./(1.+dot(d,d)*(5.+26.*(1.-lumenBase.a)));
  float glazing=clamp(lumenMeta.r*(1.-lumenBase.a),0.,1.);
  vec3 stone=lumenBase.rgb*lumenBase.rgb;
  vec3 response=stone*(.078+.77*incidence)+(.031+.52*glazing)*sheen*incidence;
  float cover=.46+.54*lumenMeta.b;
  float gain=cover*(1.-r)*(1.-r)*(.784+.342*wave)/(1.+4.8*r);
  return response*hue*gain;
}
void projectionSpill(vec3 p,vec3 n,vec3 v,inout vec3 encoded){
  vec3 value=projectionPool(projectionA,vec3(1.,.544,.478),0.,p,n,v)
    +projectionPool(projectionB,vec3(1.,.577,.169),1.,p,n,v)
    +projectionPool(projectionC,vec3(.969,.114,.087),2.,p,n,v);
  if(max(value.r,max(value.g,value.b))>.00002){
    // Powder on an upward plane scatters the sky as well as the display.
    // Keep the coloured catchlight in a vertical pane but avoid a wash
    // of red over every white terrace in the optics district.
    if(portClimate==1.){
      float snow=smoothstep(.27,.89,n.y);
      float wet=clamp(lumenMeta.r*(1.-lumenBase.a),0.,1.);
      float neutral=dot(value,vec3(.2126,.7152,.0722));
      value=mix(value,vec3(neutral),.135+.198*snow);
      value*=mix(.54-.26*snow,.84,wet);
    }
    encoded=pack(unpack(encoded)+value);
  }
}
#endif
`
