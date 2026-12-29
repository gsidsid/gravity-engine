import type { Source, Role } from './survey'

const roles: Record<Role, number> = { standby: 0, locator: 1, gate: 2, chase: 3, threshold: 4 }

// A cross-section of the volume is five weighted samples through the
// plume. Each sample rasterises at its own world depth. The opaque depth
// buffer therefore cuts the integral at a shutter, hull or roof without a
// copy of the depth texture, a second camera pass or a full-screen march.
export function optics(sources: Source[]) {
  const pos: number[] = [],
    color: number[] = [],
    axis: number[] = [],
    pulse: number[] = [],
    corner: number[] = [],
    indices: number[] = []
  for (const s of sources) {
    const role = roles[s.role]
    const vertex = (u: number, v: number, r: number, kind: number) => {
      pos.push(...s.at)
      color.push((s.rgb >> 16) / 255, ((s.rgb >> 8) & 255) / 255, (s.rgb & 255) / 255, s.power)
      axis.push(...(s.axis ?? [0, 1, 0]), s.radius)
      corner.push(u, v, r, kind)
      pulse.push(s.phase, s.ride ? 1 : 0, s.linked ? 1 : 0)
    }
    const quad = (i: number) => indices.push(i, i + 1, i + 3, i, i + 3, i + 2)
    const j = pos.length / 3
    for (const y of [-1, 1]) for (const x of [-1, 1]) vertex(x, y, 0, -role - 1)
    quad(j)
    if (role > 2) {
      // A grazing reflection on the deck in the actual plane of each
      // lens. The hoist matrix carries the pool along with its socket.
      for (const y of [-1, 1]) for (const x of [-1, 1]) vertex(x, y, 2, -role - 1)
      quad(j + 4)
    }
    if (!s.axis) continue
    for (const r of [-0.55, -0.23, 0, 0.23, 0.55]) {
      const n = s.role === 'standby' ? 10 : 23
      for (let i = 0; i <= n; i++) {
        const t = (i / n) ** 1.674
        const k = pos.length / 3
        vertex(-1, t, r, role)
        vertex(1, t, r, role)
        if (i) quad(k - 2)
      }
    }
  }
  return { pos, color, axis, corner, pulse, indices }
}

export const vertexSource = String.raw`
precision highp float;
attribute vec3 position;
attribute vec4 color, axis, corner;
attribute vec3 pulse;
uniform mat4 worldView,projection;
uniform vec4 air,control,guide;
varying vec4 optics;
varying vec4 section;
void main(){
 bool lens=corner.w<0.;
 float role=lens?-corner.w-1.:corner.w;
 bool standby=role<.5;
 bool gate=abs(role-2.)<.5;
 bool marker=role>3.5;
 float signal=control.y;
 vec3 base=position+vec3(0.,pulse.y*control.z,0.);
 vec3 origin=(worldView*vec4(base,1.)).xyz;
 float range=max(.001,length(origin));
 vec3 look=-origin/range;
 mat3 frame=mat3(worldView);
 vec3 up=frame[1];
 vec3 run=frame*axis.xyz;
 vec3 direction=normalize(run);
 float alignment=clamp(dot(direction,look),0.,1.);
 // Shield apertures viewed from underneath or across the horizon.
 float across=dot(look,up);
 float shield=smoothstep(-.018,.052,across);
 vec3 tint=color.rgb;
 float pulseGain=1.;
 float power=color.a*mix(.62,1.,air.x);
 if(standby){
  power*=1.-.58*control.w;
 }else if(role>2.5){
  float theta=pulse.z>.5?control.x*9.+pulse.x*6.2831853:control.x*4.5-pulse.x*6.2831853;
  float peak=pow(max(0.,cos(theta)),9.);
  pulseGain=marker?1.57:.253+2.33*peak;
  if(marker)tint=guide.rgb;
  power*=signal*(1.-smoothstep(1010.,2540.,range));
 }else if(gate){
  tint=mix(tint,guide.rgb,.826*signal);
  power*=signal;
 }
 if(!standby&&role<2.5)power*=guide.w;
 // Direct light is attenuated once more by the planetary atmosphere.
 // Account only for near-field extinction and the lens iris here.
 vec3 at=origin;
 if(lens&&corner.z>1.5){
  vec2 ground=vec2(dot(look,frame[0]),dot(look,frame[2]));
  at+=(frame[0]*corner.x+frame[2]*corner.y)*axis.w*(marker?23.:17.);
  optics=vec4(tint*power*pulseGain*shield,-2.);
  section=vec4(corner.xy,ground);
 }else if(lens){
  float halo=marker?.021:role>2.5?.016:.022;
  float disk=role>2.5?min(range*halo,marker?10.7:6.83):range*halo;
  float radius=max(axis.w*(marker?8.88:role>2.5?6.26:4.46),disk);
  float local=smoothstep(1.,8.1,range);
  float intensity=(.212+.788*local)*mix(.383,1.,smoothstep(.0,.294,alignment));
  intensity*=1.+.91*pow(alignment,19.);
  at.xy+=corner.xy*radius;
  optics=vec4(tint*power*pulseGain*intensity*shield,-1.);
  section=vec4(corner.xy,role,0.);
 }else{
  vec3 width=cross(direction,look);
  float w2=dot(width,width);
  width=w2>.0000001?width*inversesqrt(w2):normalize(cross(direction,abs(direction.x)<.8?vec3(1.,0.,0.):vec3(0.,0.,1.)));
  vec3 depth=cross(width,direction);
  float t=corner.y;
  float along=t*length(run);
  float housing=axis.w;
  float gradient=gate?.036:.078;
  float widthM=1.39*housing+along*gradient;
  float projected=length(origin+run*t);
  float footprint=max(widthM,.0052*projected);
  float unresolved=widthM/footprint;
  float r=corner.z;
  at+=run*t+footprint*(width*corner.x+depth*r);
  float weight=abs(r)>.4?.048:abs(r)>.01?.225:.454;
  // Dense forward-scattered core, soft aerosol skirt and a finite
  // illumination range. Use bounded axial gain when looking up the beam.
  float phase=.929+.505*alignment*alignment;
  float cut=smoothstep(.21,1.01,along)*(1.-smoothstep(.502,1.,t));
  float fall=1./(1.+3.22*t);
  float scatter=air.z*sqrt(unresolved)*weight*phase*cut*fall;
  float grazing=smoothstep(.0004,.0071,w2);
  float nearness=smoothstep(3.,18.,projected);
  float mist=exp(-along*air.y*.37);
  float distant=smoothstep(551.,3193.,range);
  scatter*=gate?1.38+1.97*distant:1.04+1.59*distant;
  optics=vec4(tint*scatter*power*nearness*grazing*mist,gate?1.:0.);
  // Interpolate transverse metres, then divide in the fragment shader.
  // Direct interpolation of the cone UV kinks the centre on diagonals.
  section=vec4(corner.x*footprint,footprint,r,along);
 }
 optics.rgb*=exp(-air.y*length(at)*.548)*air.x*air.w;
 gl_Position=projection*vec4(at,1.);
}
`

export const fragmentSource = String.raw`
precision highp float;
varying vec4 optics;
varying vec4 section;
uniform vec4 control;
void main(){
 // Keep derivatives uniform across the quad. Only the beam uses the
 // transverse coordinate, other sprite modes need a finite denominator.
 float transverse=section.x/max(abs(section.y),1e-7);
 float narrow=1./(1.+10.*fwidth(transverse));
 float amount;
 if(optics.a< -1.5){
  vec2 p=section.xy;
  float q=dot(p,p);
  float along=dot(p,section.zw);
  float across=max(0.,q-along*along);
  float film=exp(-113.*across-5.7*q)*smoothstep(-.023,.157,along);
  float falloff=.157/(1.+107.*q)+.037*exp(-6.25*q);
  amount=(falloff+.126*film)*(1.-smoothstep(.42,1.,q));
 }else if(optics.a<-.5){
  vec2 p=section.xy;
  float q=dot(p,p);
  float body=2.38*exp(-312.*q)+.986*exp(-79.*q);
  float haze=.296*exp(-12.*q)+.053*exp(-3.72*q);
  float streak=exp(-3651.*p.y*p.y-8.15*p.x*p.x);
  amount=body+haze+.174*streak;
 }else{
  float q=transverse*transverse;
  float r=section.z;
  float core=exp(-q*mix(57.,117.,optics.a))*narrow;
  float skirt=.307*exp(-5.84*q)+.073*exp(-3.06*q);
  // Low-contrast variations follow the illuminated air volume.
  float y=section.w;
  float ripple=.962+.035*sin(.072*y+.87*r+control.x*.329)+.023*sin(.209*y+control.x*.642);
  amount=ripple*(skirt+core*mix(.55,1.21,optics.a))*(1.-smoothstep(.656,1.,q));
 }
 gl_FragColor=vec4(optics.rgb*amount,1.);
}
`
