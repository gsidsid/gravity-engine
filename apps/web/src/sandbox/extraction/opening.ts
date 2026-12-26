import type { Stand } from '../berths/operations'
import { span, track, displacement } from '../berths/carriage'
import { clamp } from '../simulation/frames'

// Distances from the lane axis to the moving seams. Guide rails remain
// fixed on the north and south sills. All positions are in site metres.
export function opening(bay: Stand, open: number, rate: number) {
  if (open <= 0 || open > 1 || rate < 0.00001) return
  const c = bay.capital
  const width = c ? span(c) : 33
  const edge = c ? displacement(c, 0, open) - 0.5 * width : 67.5 * open
  const last = c ? c.leaves - 1 : 1
  const spacing = width * (1 - open)
  const outside = edge + last * spacing + width
  const sill = c ? track(c, 0) + 4.38 : 104.23
  const step = c ? 16 : 7
  const end = c ? c.v + 11 : 65.1
  const speed = (c ? c.u + 16 : 67.5) * rate
  const energy = Math.sqrt(clamp(speed / (c ? 19 : 6)))
  return { edge, spacing, last, outside, sill, step, end, energy, scale: c ? 4.15 : 1 }
}

export const spindrift = `
uniform vec4 seams,rails,drift;
uniform vec4 warning[4];

// A moving beacon cuts through the lifted deposit. Sample only the
// corner in this quadrant; the other three are beyond the optical throw.
vec3 glare(vec3 q){
  int i=q.x<0.?(q.z<0.?0:3):(q.z<0.?1:2);
  vec4 b=warning[i];
  vec2 offset=q.xz-b.xy;
  float along=dot(b.zw,offset);
  float side=dot(vec2(-b.w,b.z),offset);
  float h=q.y-drift.w;
  float r=.54+max(0.,along)*.133;
  float halo=1./(1.+.03*(dot(offset,offset)+h*h));
  float arc=exp(-(.84*side*side+2.4*h*h)/(r*r))*smoothstep(-.5,.5,along);
  vec3 red=vec3(1.,.135,.036)*(halo*.83+arc*1.91/(1.+.002*along*along));
  // Amber deck strips move with each panel, six metres either side
  // of each light centre on the small shutters, 9.5 m on the large.
  bool tall=rails.w>1.;
  float leaf=clamp(floor((abs(q.x)-seams.x)/max(.01,seams.y)),0.,seams.z);
  float halfWidth=.5*(seams.w-seams.x-seams.z*seams.y);
  float x=abs(q.x)-seams.x-leaf*seams.y-halfWidth;
  float dx=abs(x)-halfWidth+(tall?11.:2.28);
  float y=q.y-leaf*rails.y-(tall?.894:0.);
  float dz=tall?abs(mod(q.z,shutter.z)-.5*shutter.z)-9.5:
    abs(abs(q.z)-min(2.,floor(abs(q.z)/24.+.5))*24.)-6.;
  float gap=dx*dx+y*y+max(0.,dz)*max(0.,dz);
  return red+vec3(.79,.366,.083)/(1.+gap*(tall?.041:.21));
}

// A thin ejecta source anchored to a moving roof edge. At height the
// sheet widens and rolls outward. There is no density under the leaf.
float roll(float x,float h,float width,float height){
  float d=(x-.14*h)/(width+.436*max(h,0.));
  float y=h/height;
  return smoothstep(-.1,1.5,h)*exp(-d*d-y*y);
}

vec2 ejecta(vec3 p){
  float scale=rails.w;
  float y=p.y/scale;
  vec2 a=abs(p.xz);
  // Keep the clear flight corridor and everything below the roof dry,
  // even in crosswind. Above the rails a small amount can blow past.
  float limit=max(a.x-seams.x,a.y-rails.z)/scale;
  if(limit< -2.-.74*y||y<=0.)return vec2(0.);
  float sec=thrust.x/sqrt(scale);
  vec2 q=p.xz/scale-drift.xy*(y*.047);
  // The bottom breaks free with the bogie. Higher, older wisps shear
  // against the prevailing wind and run ahead of the train.
  vec2 moving=q-vec2(sign(q.x)*seams.x/scale,0.);
  // Shear the sampling axes so a repetition of the small periodic
  // field cannot line up along either 1.7 km guide rail.
  vec3 at=vec3(moving.x+.374*moving.y,y-sec*6.72+.141*moving.x,moving.y-.261*moving.x)*.0117;
  vec4 gust=textureLod(turbulence,at,0.);
  vec4 curl=textureLod(turbulence,at.yzx*3.719+.351*gust.gbr+vec3(.0,-.073*sec,.0),0.);
  vec2 shear=(gust.gb-.5)*(.57*y+3.17)+(curl.ga-.5)*3.93;
  vec2 origin=abs(q+shear);
  float strength=clamp(.535*gust.r+.317*curl.r+.21*curl.a,0.,1.);
  float height=(3.47+21.*gust.r)*(1.+.71*gust.a)*(.29+.71*drift.z);
  float x=origin.x-seams.x/scale,z=origin.y-rails.z/scale;
  float pitch=seams.y/scale;
  float last=seams.z;
  float rise=rails.y/scale;
  float rim=roll(x,y,5.37,height);
  float gallery=roll(x-pitch,y-rise,3.59,.84*height);
  if(last>1.)gallery+=roll(x-pitch*2.,y-2.*rise,3.08,height*.76);
  float farEdge=origin.x-seams.w/scale;
  float tail=roll(farEdge,y-rise*last,3.52,height*.72);
  float ribbon=(rim+gallery*.68+tail)*(1.-smoothstep(-1.,7.,z));
  // Bogies scrape deposits from the transverse tracks. The raised end
  // housings throw a taller cross-plume that spills beyond the apron.
  float carriage=roll(z,y,4.8,height*1.28)*smoothstep(-5.,5.,x)*(1.-smoothstep(0.,12.,farEdge));
  float shearLayer=smoothstep(.241,.738,strength)*(.26+1.212*curl.b);
  float edge=limit+y*(.12+.56*(gust.b-.5));
  float density=(ribbon+1.74*carriage)*shearLayer*smoothstep(-1.82-.31*y,.73+.08*y,edge);
  density*=1.-smoothstep(34.,43.,y-seams.z*rise);
  // Greater penetration of skylight through the upper fragments.
  float skylight=.372+.45*smoothstep(1.,19.,y)+.31*gust.g+.18*(1.-density);
  return vec2(max(0.,density),max(.2,skylight));
}

vec4 outside(vec3 base,vec3 ray,float stopM){
  float scale=rails.w;
  vec3 origin=eye-vec3(0.,rails.x,0.);
  vec3 dimensions=vec3(seams.w+47.*scale,22.*scale+seams.z*rails.y*.5,rails.z+47.*scale);
  vec2 interval=segment(origin-vec3(0.,dimensions.y,0.),ray,dimensions);
  float begin=max(interval.x,0.),end=min(stopM,interval.y);
  if(end<=begin)return vec4(0.,0.,0.,1.);
  float jitter=fract(phaseShift+52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  int steps=end-begin>126.*scale?24:14;
  float dt=(end-begin)/float(steps);
  float sunlit=smoothstep(-.04,.17,sun.y);
  float mu=max(0.,dot(ray,sun));
  float phase=.114*pow(mu,3.)+.442*pow(mu,22.);
  vec3 mineral=mix(vec3(.836,.561,.349),vec3(.859,.924,.982),room.w);
  vec3 light=mineral*mix(vec3(.228,.291,.379),vec3(.96,.965,.954),sunlit);
  // A short sunward trace catches the cloud shadow on the cladding.
  // Only receiving roof surfaces participate, never the flight deck or sky.
  vec3 receiver=origin+ray*stopM;
  vec3 loss=vec3(0.);
  if(sunlit>0.&&receiver.y>=-.6&&receiver.y<=rails.y*seams.z+8.){
    float shadow=ejecta(receiver+sun*(5.5*scale)).x;
    shadow+=.62*ejecta(receiver+sun*(13.*scale)).x;
    loss=base*vec3(.39,.33,.29)*min(1.,shadow)*sunlit*drift.z;
  }
  vec3 glow=vec3(0.);
  float T=1.;
  for(int i=0;i<24;i++){
    if(i>=steps)break;
    vec3 q=origin+ray*(begin+(float(i)+jitter)*dt);
    vec2 amount=ejecta(q);
    if(amount.x<=.0007)continue;
    float opacity=1.-exp(-.216*dt*amount.x*drift.z/scale);
    vec3 color=light*amount.y+vec3(1.,.881,.731)*phase*sunlit;
    color=min(color,vec3(.801))+.173*(1.-exp(-max(vec3(0.),color-.801)*5.78));
    color+=glare(q);
    glow+=T*opacity*color;
    T*=1.-opacity;
    if(T<.008)break;
  }
  return vec4(glow-loss*T,T);
}
`
