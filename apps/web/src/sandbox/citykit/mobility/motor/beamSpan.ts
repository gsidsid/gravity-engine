import type { Matrix } from '@babylonjs/core/Maths/math.vector'

// The existing traffic light survey gives the midpoint and the right
// lens in the banked road frame. Rotate that half-span through the site
// frame, keeping the pitch and camber. The last component distinguishes
// a stop pair (-1) from dipped beams (+1 and the distance in metres to
// their overlap). Zero leaves a conventional line light untouched.
export function beamSpan(out: Float32Array, frame: Matrix, x:number, y:number, z:number,
  tail:boolean, overlap=0) {
  const m=frame.m
  out[0]=x*m[0]+y*m[4]+z*m[8]
  out[1]=x*m[1]+y*m[5]+z*m[9]
  out[2]=x*m[2]+y*m[6]+z*m[10]
  out[3]=tail ? -1 : 1+overlap
}

// Shared by road lighting and precipitation. A signed mounting axis
// keeps the dipped cutoff level with the car on a grade. The wider,
// fainter foreground lobe and the distant optical hot spot add to the
// same photometric distribution. Never shine through the bumper.
export const beamProfile=String.raw`
float beamFlux(vec3 delta,vec3 forward,vec3 right,vec3 up,bool brake){
  float z=-dot(delta,forward);
  if(z<=0.)return 0.;
  float width=abs(dot(delta,right));
  float height=-dot(delta,up);
  // The axis is dipped. Reconstruct the bumper plane before opening
  // either optic. Ground directly below the lens is still shielded.
  float open=smoothstep(.009,brake?.24:.405,z+.08*height);
  if(brake){
    // Broad ground return from two red diffuser panels. Shade the
    // sheet metal immediately behind the buried reflector cups.
    return open*(1.-smoothstep(.179+.55*z,.318+1.39*z,width))
               *(1.-smoothstep(.11+.19*z,.31+.69*z,height));
  }
  vec2 uv=vec2(width,height)/max(z,.23);
  float shutter=1.-smoothstep(.044,.096,uv.y);
  float inner=exp2(-dot(uv*uv,vec2(17.,53.)));
  float fringe=1.-smoothstep(.108,.63,uv.x);
  // The beam datum already falls 8 cm per metre. The foreground
  // passes under the edge at a steeper angle than the centre ray.
  float wash=fringe*(1.-smoothstep(.246,.79,-uv.y));
  return open*shutter*(8.42*wash+10.7*inner);
}
`

// The rail and landing beacons use their original line source. Road
// optics use two finite apertures. Their specular images follow the
// mirror ray down the wet pavement, never a luminous bar under the car.
export const beamSurface=String.raw`
vec3 beamAt(vec3 A,vec3 D,vec4 mount,float reach,vec3 energy,
  vec3 N,vec3 V,vec3 R,vec3 body,vec3 f0,float nv,float a,bool leaf){
  bool brake=mount.w<0.;
  vec3 shift=mount.xyz;
  vec3 right=normalize(shift);
  vec3 forward=normalize(D);
  vec3 up=normalize(cross(forward,right))*(brake?-1.:1.);
  A-=max(0.,mount.w-1.)*forward;
  vec3 total=vec3(0.);
  float span=length(D)+max(0.,mount.w-1.);
  for(int k=0;k<2;++k){
    vec3 delta=A+(k==0?-shift:shift);
    float flux=beamFlux(delta,forward,right,up,brake);
    if(flux<.00001)continue;
    float dist=max(.001,length(delta));
    float end=1.-smoothstep(.46,1.,dist/(reach+span));
    float radius=brake?.058:.039;
    vec3 light=energy*(.5*flux*end)/(dist*dist+radius*radius+.027);
    vec3 L=delta/dist;
    float nl=dot(N,L);
    total+=light*body*.3183*(max(nl,0.)+(leaf?.3*max(-nl,0.):0.));
    if(nl<=0.)continue;
    // Resolve just the portion of the rectangular lens nearest the
    // reflected ray. Include its finite height in the specular width.
    vec3 miss=R*dot(R,delta)-delta;
    float halfWidth=brake?.173:.082;
    vec3 S=normalize(delta+right*clamp(dot(miss,right),-halfWidth,halfWidth)
                        +up*clamp(dot(miss,up),-.019,.019));
    vec3 H=normalize(S+V);
    float nh=clamp(dot(N,H),0.,1.),vh=clamp(dot(V,H),0.,1.);
    float sl=max(0.,dot(N,S)),wide=clamp(a+radius/(2.*dist),0.,1.);
    float a2=max(1e-5,wide*wide),dd=nh*nh*(a2-1.)+1.;
    float denom=sl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(sl*sl*(1.-a2)+a2);
    float lobe=a2/(3.14159*dd*dd)*.5/max(.0001,denom);
    total+=light*sl*min(lobe,64.)*(f0+(1.-f0)*pow(1.-vh,5.))*(leaf?.08:1.);
  }
  return total;
}
`
