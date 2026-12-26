// All positions here are in metres in the moving table's frame. Reflect
// into a small analytic model of the installed emitters, including lamps
// *behind* the camera. Cost is independent of the number of dock meshes.
export const chamber = `
uniform float clearanceM;
float sq(float x){return x*x;}
float bell(vec2 delta,float r){
  return exp(-dot(delta,delta)/(r*r));
}
// Soft contact of the centre and outboard bells under diffuse ceiling
// light. The footprint grows and loses solid angle as the craft climbs.
float contactMask(vec2 p){
  float h=max(0.,clearanceM);
  float falloff=1./(1.+sq(h*.195));
  if(dot(belly.zw,belly.zw)>.001){
    // The landing gear already shades its own pads. Add the broader
    // penumbra of the belly without moving it with the exhaust vanes.
    vec2 front=normalize(belly.zw);
    vec2 local=vec2(dot(p-belly.xy,front),dot(p-belly.xy,vec2(-front.y,front.x)));
    vec2 footprint=local/(vec2(8.1,3.75)+.68*h);
    return 1.-.51*falloff*exp(-dot(footprint,footprint));
  }
  vec2 d=p-nozzles;
  vec2 outer=d-(dot(d,jets.xy)>0.?1.:-1.)*jets.xy;
  float hull=bell(d,6.87+.72*h);
  float bells=.59*bell(d,1.69+.59*h)+.48*bell(outer,1.39+.59*h);
  return 1.-falloff*(.26*hull+bells/(1.+.51*h));
}

// Convolve small embedded markers with a rough surface. The elongated
// component tracks the view direction and broadens at grazing angles.
float lensPool(vec2 d,vec3 ray){
  float r2=dot(d,d);
  float ahead=max(0.,dot(d,ray.xz));
  float radial=max(0.,r2-ahead*ahead*.96);
  return .146*exp(-.21*r2)+.30*exp(-2.42*radial);
}
vec3 markers(vec2 p,vec3 ray){
  vec3 amber=vec3(1.,.453,.129);
  if(ducts.x==0.){
    float sector=floor(atan(p.x,p.y+1.e-6)*3.81971863+.5);
    float a=sector*.261799388;
    vec2 d=49.94*vec2(sin(a),cos(a))-p;
    vec3 color=mod(sector,3.)==0.?vec3(.981,.938,.773):amber;
    return color*lensPool(d,ray);
  }
  // Transport table sockets. Only the nearest member of each row can
  // contribute at this radius, including the first and last lamps.
  float side=p.x<0.?-1.:1.;
  vec3 stepZ=vec3(19.,47.,54.);
  vec3 z=stepZ*clamp(floor(p.y/stepZ+.5),-9.,9.)-p.y;
  vec3 x=side*vec3(41.5,69.,extent.x-78.)-p.x;
  return vec3(.356,.795,1.)*lensPool(vec2(x.x,z.x),ray)
    +amber*(lensPool(vec2(x.y,z.y),ray)+lensPool(vec2(x.z,z.z),ray));
}

// Intersect a reflected ray with the walls or sliding roof. A growing
// footprint on those planes is the rough specular lobe. Integrate the
// width of the strip as well as the distance to its closest point.
vec3 stripReflection(vec3 p,vec3 r,float rough){
  vec3 t=(extent-sign(r)*p)/max(abs(r),vec3(.0001));
  float hit=min(t.x,min(t.y,t.z));
  float width=max(1.,rough*hit);
  // Close to a corner the lobe covers two or three planes. Integrate
  // their weights continuously instead of popping from wall to ceiling.
  vec3 coverage=1.-smoothstep(vec3(0.),vec3(1.8*width),t-hit);
  coverage/=dot(coverage,vec3(1.));
  vec3 light=vec3(0.);
  if(coverage.y>0.){
    vec3 ceiling=p+t.y*r;
    vec2 offset;
    if(ducts.x>0.){
      float along=fract(ceiling.z/shutter.z)-.5;
      offset=vec2(abs(ceiling.x)-shutter.x,max(0.,abs(along)*shutter.z-10.));
    }else{
      float x=abs(ceiling.x);
      float leaf0=16.5+67.5*room.z;
      float leaf1=49.5+34.5*room.z;
      float rail=min(abs(abs(x-leaf0)-11.),abs(abs(x-leaf1)-11.));
      offset=vec2(rail,max(0.,abs(ceiling.z-24.*clamp(floor(ceiling.z/24.+.5),-2.,2.))-4.));
    }
    float led=bell(offset,width);
    float sky=1.-smoothstep(-width,width,abs(ceiling.x)-extent.x*room.z);
    sky*=smoothstep(.0,.12,room.z)*smoothstep(-.074,.12,sun.y);
    light+=coverage.y*(vec3(.084,.142,.195)*sky+vec3(.375,.509,.631)*led*min(1.,4.7/width));
  }
  if(ducts.x>0.)return light;
  if(coverage.z>0.){
    vec3 wall=p+t.z*r;
    float strip=42.*clamp(floor(wall.x/42.+.5),-1.,1.);
    vec2 gap=vec2(max(0.,abs(wall.x-strip)-15.1),wall.y+room.x-41.68);
    light+=coverage.z*vec3(.476,.386,.25)*bell(gap,width)*min(1.,3.34/width);
  }
  if(coverage.x>0.){
    vec3 wall=p+t.x*r;
    float strip=38.6*clamp(floor(wall.z/38.6+.5),-1.,1.);
    float y=wall.y+room.x;
    float end=max(0.,abs(wall.z-strip)-13.55);
    float warm=bell(vec2(end,y-30.73),width);
    float cool=bell(vec2(end,min(abs(y-60.54),abs(y-88.53))),width);
    vec3 lamp=mix(vec3(.496,.254,.107),vec3(.19,.37,.531),room.w);
    light+=coverage.x*(vec3(.546,.268,.111)*warm+lamp*cool)*min(1.,3.34/width);
  }
  return light;
}

// Return an additive term and a multiplier, as for the airborne dust.
// Reject the far side of the box. A clear opening must never receive
// reflections or cast deck shadows on the sky or the cockpit.
vec4 chamberLight(vec3 p,vec3 ray){
  vec4 light=vec4(0.,0.,0.,1.);
  vec2 border=extent.xz-abs(p.xz);
  if(p.y<-.34||p.y>extent.y||min(border.x,border.y)<-1.5)return light;
  float edge=min(border.x,border.y);
  float above=p.y+room.x;
  bool shortBay=ducts.x==0.;
  if(shortBay){
    // Warm pools on the inward-facing doors under the gallery rails.
    // Include the changing height of the table below the fixed lamps.
    float x=p.x-42.*clamp(floor(p.x/42.+.5),-1.,1.);
    float z=p.z-38.6*clamp(floor(p.z/38.6+.5),-1.,1.);
    float end=exp(-sq(max(0.,border.y-3.)*.047)-sq(x*.057)-sq((above-24.)*.041));
    float side=exp(-sq(max(0.,border.x-3.)*.05)-sq(z*.061)-sq((above-17.)*.055));
    light.rgb+=vec3(.135,.095,.057)*end+vec3(.126,.059,.022)*side;
    light.a-=.23*exp(-max(edge,0.)*.27-max(0.,p.y)*.235);
  }
  if(p.y<.42 && ray.y<0. && edge>0.){
    vec4 wear=textureLod(turbulence,vec3(.026*p.x,.023*p.z,.61),0.);
    vec4 grit=textureLod(turbulence,vec3(p.xz*.147,.31),0.);
    vec3 reflected=reflect(ray,normalize(vec3((grit.x-.5)*.014,1.,(grit.z-.5)*.014)));
    float rough=.034+.036*wear.g+.009*grit.y;
    float sheen=.391+.438*wear.r+.136*(grit.a-.5);
    vec3 spec=stripReflection(p,reflected,rough)*(.48+.52*sq(1.+ray.y));
    light.rgb+=sheen*(spec+markers(p.xz,ray));
    float visible=contactMask(p.xz);
    light.a*=visible*(.935+.097*grit.g+.12*(wear.b-.5));
    light.rgb*=visible;
  }
  return mix(vec4(0.,0.,0.,1.),light,room.y);
}
`
