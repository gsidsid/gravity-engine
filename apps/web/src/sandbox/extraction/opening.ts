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
  return { edge, spacing, last, outside, sill, step, end, energy, speed, scale: c ? 4.15 : 1 }
}

export const spindrift = `
uniform vec4 seams,rails,drift,advection,airflow;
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

// Backtrace to a narrow strip of snow or dust on the moving seal. Older
// material trails the leaf. Its spread is greatest along the crosswind.
float sheet(float dx,float h,float rise,float width,float travel) {
  if(h<=0.)return 0.;
  float age=h/(rise+1.);
  float x=(dx+travel*min(1.21,age))/(width+h*.63);
  return smoothstep(0.,.49,h)*exp(-x*x-1.3*age*age);
}

vec2 ejecta(vec3 p){
  float scale=rails.w;
  float y=p.y/scale;
  float top=seams.z*rails.y/scale;
  if(y<=0.||y>top+29.)return vec2(0.);
  // Scale the speed with the square root of length, without scaling
  // weather or granting the larger doors a kilometre-high cloud.
  float root=sqrt(scale);
  float clock=thrust.x/root;
  vec2 drifted=(p.xz-.62*advection.xy)/scale;
  vec2 current=airflow.xy/root;
  drifted-=current*dot(current,drifted)/(.79*dot(current,current)+51.)*.41;
  vec3 at=vec3(drifted.x+.417*drifted.y,.34*y-clock*1.27,drifted.y-.237*drifted.x);
  vec4 wind=textureLod(turbulence,at*vec3(.0059,.0183,.0073),0.);
  float gust=.53+.65*advection.z;
  float eddy=wind.g-.5;
  float above=max(.0,y-top*.49);
  float age=root*min(2.32,y*.083+above*.114)*(.76+.37*wind.a);
  vec2 q=(p.xz-airflow.xy*(age*.823))/scale;
  vec2 jitter=vec2(eddy,wind.b-.5)*gust*(2.28+.655*above);
  vec2 origin=q+jitter;
  vec2 rim=abs(origin)-vec2(seams.x,rails.z)/scale;
  float pitch=seams.y/scale, rise=rails.y/scale;
  float tail=abs(origin.x)-seams.w/scale;
  float lag=min(11.,airflow.w/root*.83);
  // The aperture is dry below the moving seal. Some dust can cross it
  // above the rail and trail downwind. The width of that strip is finite.
  float dry=max(rim.x+lag,rim.y);
  if(dry< -5.-y||rim.y>8.+y||tail>8.+y)return vec2(0.);
  vec3 filaments=vec3(at.x+.37*at.z,at.y-.31*clock,at.z-.27*at.x);
  filaments.y+=1.03*y;
  vec4 curl=textureLod(turbulence,filaments*vec3(.019,.033,.023)+.263*wind.brg,0.);
  vec2 noise=(curl.ga-.5)*(1.81+.234*above)*gust;
  rim+=noise;
  tail+=noise.x;
  float riseWind=1.+.064*airflow.z+.28*eddy;
  float height=(4.64+10.74*wind.r+3.79*curl.b)*(.45+.55*drift.z)*riseWind;
  // A faster drag near the leading seal, a lower wake in the lee of
  // each nested panel. Only distances to the geometry are mirrored.
  float apron=sheet(rim.x,y,height,2.78,lag);
  float overlaps=sheet(rim.x-pitch,y-rise,.71*height,2.29,.45*lag);
  if(seams.z>1.)overlaps+=sheet(rim.x-2.*pitch,y-2.*rise,.62*height,2.1,.29*lag);
  float rear=sheet(tail,y-rise*seams.z,.63*height,2.17,.31*lag);
  float edge=(apron+.61*overlaps+.48*rear)*(1.-smoothstep(-1.,5.,rim.y));
  float track=sheet(rim.y,y,height*1.29,3.5,0.)*smoothstep(-7.,3.,rim.x)*(1.-smoothstep(.0,9.,tail));
  float grains=.54*wind.a+.27*wind.r+.37*curl.r-.12;
  float release=mix(.197,1.18,smoothstep(.17,.878,grains));
  float stream=1.+.32*dot(airflow.xy/max(1.,length(airflow.xy)),vec2(eddy,curl.g-.5));
  // Widening turbulent wake behind the concentrated lip. The launch
  // speed across the stack decreases with each successive carriage.
  float sweep=sheet(rim.x+.62*lag,y,height*1.26,5.3,.7*lag);
  float mantle=sweep*(1.-smoothstep(-2.,8.,rim.y));
  float density=(edge+.49*mantle+1.39*track)*release*stream*(.57+.78*curl.a);
  density*=smoothstep(-5.-y,-.43*y,dry)*(1.-smoothstep(19.,29.,y-top));
  float skylight=.61+.26*smoothstep(0.,8.,y)+.25*(wind.g-.4)-.11*min(1.,density);
  return vec2(max(0.,density)*advection.w,skylight);
}

vec4 outside(vec3 base,vec3 ray,float stopM){
  float scale=rails.w;
  vec3 origin=eye-vec3(0.,rails.x,0.);
  // Only the opening and a short downwind runout can contain material.
  vec2 margin=scale*vec2(24.)+min(abs(airflow.xy),vec2(35.))*sqrt(scale)*1.74;
  vec3 dimensions=vec3(seams.w+margin.x,14.5*scale+seams.z*rails.y*.5,rails.z+margin.y);
  vec2 interval=segment(origin-vec3(0.,dimensions.y,0.),ray,dimensions);
  float begin=max(interval.x,0.),end=min(stopM,interval.y);
  if(end<=begin)return vec4(0.,0.,0.,1.);
  float jitter=fract(phaseShift+52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  int steps=end-begin>98.*scale?22:14;
  float dt=(end-begin)/float(steps);
  float sunlit=smoothstep(-.04,.17,sun.y);
  float mu=max(0.,dot(ray,sun));
  float phase=.1*pow(mu,3.)+.329*pow(mu,19.);
  vec3 mineral=mix(vec3(.863,.652,.481),vec3(.871,.933,.974),room.w);
  vec3 light=mineral*mix(vec3(.183,.24,.321),vec3(.927,.913,.892),sunlit);
  vec3 receiver=origin+ray*stopM;
  float shadow=0.;
  if(sunlit>0.&&receiver.y>=-.6&&receiver.y<=rails.y*seams.z+8.){
    shadow=ejecta(receiver+sun*(3.3*scale)).x+.46*ejecta(receiver+sun*(8.*scale)).x;
  }
  vec3 glow=vec3(0.);
  float T=1.;
  for(int i=0;i<22;i++){
    if(i>=steps)break;
    vec3 q=origin+ray*(begin+(float(i)+jitter)*dt);
    vec2 amount=ejecta(q);
    if(amount.x<.0007)continue;
    float opacity=1.-exp(-.124*dt*amount.x*drift.z/scale);
    vec3 color=light*amount.y+vec3(1.,.881,.731)*phase*sunlit;
    color+=glare(q)*(.71-.36*sunlit);
    glow+=T*opacity*color;
    T*=1.-opacity;
    if(T<.044)break;
  }
  return vec4(glow,T*exp(-.104*shadow*sunlit*drift.z));
}
`
