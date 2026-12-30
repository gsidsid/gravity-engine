import { beamProfile, beamSurface } from '../citykit/mobility/motor/beamSpan'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'

/** Light from a moving source: a flame, a flare or a burning part.
 * A source of some length, such as an exhaust, runs from `from` to `to`. */
export type Lamp = {
  from: Vector3
  to: Vector3
  /** Linear light of the whole source, in the units of the sun: this much
   * reaches a surface one metre away. */
  color: [number, number, number]
  /** Thickness of the source, and the distance where its light ends, metres. */
  radius: number
  reach: number
  /** Fixed overhead street luminaire with an opaque upper housing. */
  shielded?: boolean
  /** Issued six-head motorway span, with a break at the centre post. */
  splitMedian?: boolean
  /** World half-span and beam mount for paired road lights, in metres. */
  opticalPair?: Float32Array
}
export const lampLimit = 8

/** In `lampsAt`, H and a2 follow the shading stage: N, V unit vectors, F0 the
 * mirror colour, body the diffuse one. */
export const lampsGLSL = String.raw`
uniform vec4 lampFrom[${lampLimit}],lampTo[${lampLimit}];
uniform vec3 lampColor[${lampLimit}];
uniform vec4 lampPair[${lampLimit}];
${beamProfile}
${beamSurface}
uniform float lamps;
vec3 lampsAt(vec3 P,vec3 N,vec3 V,vec3 body,vec3 f0,float rough,bool leaf){
  vec3 sum=vec3(0.);
  float nv=clamp(dot(N,V),.02,1.),a=rough*rough;
  vec3 R=reflect(-V,N);
  for(int i=0;i<${lampLimit};i++){
    if(float(i)>=lamps)break;
    vec3 A=lampFrom[i].xyz-P,D=lampTo[i].xyz-lampFrom[i].xyz;
    bool hood=lampTo[i].w<0.;
    float reach=abs(lampFrom[i].w),radius=abs(lampTo[i].w),l2=max(1e-6,dot(D,D));
    if(lampPair[i].w!=0.){
      vec3 nearest=A-D*clamp(dot(A,D)/l2,-1.,0.);
      if(dot(nearest,nearest)<(reach+1.)*(reach+1.))
        sum+=beamAt(A,D,lampPair[i],reach,lampColor[i],N,V,R,body,f0,nv,a,leaf);
      continue;
    }
    // Diffuse light comes mostly from the nearest part of the source.
    float t=clamp(-dot(A,D)/l2,0.,1.);
    vec3 L=A+D*t;
    float d=length(L);
    if(d>reach)continue;
    float below=L.y;
    L/=max(d,1e-4);
    float window=1.-pow(d/reach,4.);window*=window;
    // Seen from close by, a long source fills more of the sky than a point.
    float fall=window/(d*d+radius*radius+.5*d*sqrt(l2));
    float facing=dot(N,L);
    float nl=clamp((facing+min(.4,radius/max(d,radius)))/(1.+min(.4,radius/max(d,radius))),0.,1.);
    vec3 light=lampColor[i]*fall;
    // When the observer is level with an expressway crosshead the
    // long strip passes through the post. Its nearest luminous edge is
    // actually 2.48 - .362 * 1.393 metres from the post (before stretch).
    // Return the missing squared component to the mean-square distance,
    // and resolve the inward cutoff of the two nearest hoods. The lane
    // footprint keeps its full original strip below the service zone.
    if(lampFrom[i].w<0.&&below>0.&&below<4.9&&d<7.){
      float span=sqrt(l2);
      float halfGap=(.5*span-(.45/.73)*radius)*((2.48-.362*1.393)/9.987);
      float miss=halfGap-span*abs(t-.5);
      if(miss>0.){
        float edge=sqrt(d*d+miss*miss);
        float power=(d*d+radius*radius+.5*d*span)/(edge*edge+radius*radius+.5*edge*span);
        float angle=smoothstep(.182,.809,below/edge);
        float pair=mix(1./3.,1.,smoothstep(1.33,4.82,below));
        float resolve=smoothstep(0.,.7,miss/halfGap)*
                      (1.-smoothstep(2.93,4.9,below))*(1.-smoothstep(4.1,7.,d));
        light*=mix(1.,power*angle*pair,resolve);
      }
    }
    if(hood)light*=smoothstep(.12,.56,L.y);
    sum+=light*body*.3183*(nl+(leaf?.3*max(0.,-facing):0.));
    // The highlight comes from the part nearest to the mirrored ray.
    float rd=dot(R,D),k=clamp((dot(R,A)*rd-dot(A,D))/max(1e-6,l2-rd*rd),0.,1.);
    vec3 S=A+D*k,off=dot(S,R)*R-S;
    S+=off*clamp(radius/max(length(off),1e-4),0.,1.);
    // A dark heated road laminate can resolve the six separate apertures.
    // Matching the port's .069 clear pane AND the low scatter of road
    // film (.118 of .012/.016/.018) leaves paint, store glazing, the
    // dry showroom and ordinary street lamps on their own responses.
    if(lampFrom[i].w<0.&&abs(rough-.069)<.004&&abs(f0.r-.04)<.0001&&
       body.b>.0016&&body.b<.0027&&body.r<.0019&&below>0.&&R.y>.055){
      // Project the reflected ray onto the plane of the installed
      // crossbar. The bank stores its longest equal-area lens radius.
      // Recover the width along the road and the stretched pitch from
      // that radius and the two halo margins. Resolve the nearest lens
      // only. The small housing stagger is below the filter footprint.
      float span=sqrt(l2),stretch=(.5*span-(.45/.73)*radius)/9.987;
      vec3 axis=D/span,along=normalize(cross(axis,vec3(0.,1.,0.)));
      vec3 up=cross(along,axis),mid=A+D*.5;
      vec3 aim=R*(dot(mid,up)/max(.046,dot(R,up)))-mid;
      float station=dot(aim,axis),u=abs(station)/stretch;
      float centre=u<4.3075?2.48:u<8.061?6.135:9.987;
      float panel=u<4.3075?1.393:u<8.061?1.69:2.02;
      float outer=3.14159*radius*radius/(.73*.73*.724*2.02*stretch);
      float inner=outer-.762*.619;
      float width=u<8.061?inner:outer;
      float halfLens=panel*.362*stretch;
      float offset=(station<0.?-1.:1.)*centre*stretch;
      S=mid+axis*(offset+clamp(station-offset,-halfLens,halfLens))+
            along*clamp(dot(aim,along),-.5*width,.5*width);
      // The reflected patch sees one aperture's share of the power,
      // at its real range. The broad diffuse pool above is unchanged.
      float share=.5*panel*width/(inner*(1.393+1.69)+outer*2.02);
      float area=2.*halfLens*width;
      light*=share*(d*d+radius*radius+.5*d*span)/(dot(S,S)+area/3.14159);
    }
    float sd=max(length(S),1e-3);S/=sd;
    if(hood)light*=smoothstep(.12,.56,S.y);
    vec3 H=normalize(S+V);
    float nh=max(0.,dot(N,H)),vh=clamp(dot(V,H),0.,1.),sl=max(0.,dot(N,S));
    float wide=clamp(a+radius/(2.*sd),0.,1.),a2=max(1e-5,a*a),spread=a/max(a,wide);
    float dd=nh*nh*(a2-1.)+1.;
    float lobe=a2/(3.14159*dd*dd)*spread*.5/max(1e-4,sl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(sl*sl*(1.-a2)+a2));
    // The leaves of a spray point every way, so they glitter and never flash.
    sum+=(leaf?.08:1.)*light*sl*min(lobe,40.)*(f0+(1.-f0)*pow(1.-vh,5.));
  }
  return sum;
}
`

const from = new Float32Array(lampLimit * 4),
  to = new Float32Array(lampLimit * 4),
  pairs = new Float32Array(lampLimit * 4),
  color = new Float32Array(lampLimit * 3)
/** Hand the brightest lamps near the eye to the shading stage. */
export function light(effect: Effect, lamps: Iterable<Lamp>, eye: Vector3) {
  const near: { lamp: Lamp; worth: number; d2: number }[] = []
  for (const lamp of lamps) {
    const power = Math.max(...lamp.color)
    if (!(power > 1e-3) || !(lamp.reach > 0)) continue
    const dx = lamp.from.x - eye.x,
      dy = lamp.from.y - eye.y,
      dz = lamp.from.z - eye.z
    const d2 = dx * dx + dy * dy + dz * dz
    near.push({ lamp, worth: power / (100 + d2), d2 })
  }
  if (near.length > lampLimit) {
    near.sort((a,b) => b.worth-a.worth)
    // Overhead spans carry the power of six heads. A nearby moving
    // pool on wet pavement has a much smaller area, but occupies the
    // foreground. Let at most two such pools displace distant hoods.
    // Exhaust and landing lights always keep their original priority.
    let room=2
    for (let j=0;j<lampLimit;j++) if (near[j].lamp.opticalPair?.[3]) room--
    for (let k=lampLimit-1;room>0 && k>=0;k--) {
      if(!near[k].lamp.shielded)continue
      let best=-1
      for(let j=lampLimit;j<near.length;j++){
        const candidate=near[j]
        if(!candidate.lamp.opticalPair?.[3] || candidate.d2>=22*22 ||
          candidate.d2>=near[k].d2)continue
        if(best<0 || candidate.d2<near[best].d2)best=j
      }
      if(best<0)continue
      near[k]=near[best]
      near.splice(best,1)
      room--
    }
    near.length=lampLimit
  }
  pairs.fill(0)
  near.forEach(({ lamp }, i) => {
    // The sign carries the split on registered spans only. Reach
    // remains positive in the model and is used to the fourth power
    // by the weather pass, whose full-strip response is unchanged.
    const reach = lamp.shielded && lamp.splitMedian ? -lamp.reach : lamp.reach
    from.set([lamp.from.x, lamp.from.y, lamp.from.z, reach], i * 4)
    to.set([lamp.to.x, lamp.to.y, lamp.to.z, lamp.shielded ? -lamp.radius : lamp.radius], i * 4)
    color.set(lamp.color, i * 3)
    if(lamp.opticalPair) pairs.set(lamp.opticalPair, i*4)
  })
  effect.setFloat('lamps', near.length)
  if (!near.length) return
  effect.setFloatArray4('lampPair', pairs)
  effect.setFloatArray4('lampFrom', from).setFloatArray4('lampTo', to).setFloatArray3('lampColor', color)
}

/** For blended materials: how much of a soft body `thickness` metres deep is
 * in front of the surface behind it. `depth` is the distance along the view
 * axis, which is gl_Position.w. Add 'surfaceGuide' to the samplers and pass the
 * material to `Pipeline.soften`. */
export const softEdge = String.raw`
uniform highp sampler2D surfaceGuide;
float softEdge(float depth,float thickness){
  vec2 size=vec2(textureSize(surfaceGuide,0));
  float behind=abs(texelFetch(surfaceGuide,ivec2(min(gl_FragCoord.xy*.5,size-1.)),0).z);
  return behind==0.?1.:clamp((behind-depth)/thickness,0.,1.);
}
`
