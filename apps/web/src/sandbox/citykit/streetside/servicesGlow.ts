import { workStrips } from '../market/taskOptics.ts'
import { serviceCircuits, serviceNames } from './servicesLight.ts'

// One short list per cabinet, shared with the mounting drawings. These
// are task lights *inside* the equipment, so they never get a slot in a
// district irradiance texture and cannot follow a rider down the street.
// The recessed letter flap has its own glazed ceiling bar. Its optical
// centre is at z=.138, far behind the rain hood and the parcel doors.
// The original glazed fitting supplies both distances.
const rows=serviceNames.map(id=>{
  const rail=serviceCircuits[id]
  return id==='wharf-parcels'?
    [...rail,{x:-.869,y:1.926,z:.145,width:.823,throw:.864,flux:.83}]:rail
})
// Side-mounted fixtures have their own rebate and work surface. Rotate
// the coordinates only for that lens. Use the same surveyed optical
// origin and falloff as the front of a switchboard.
const sockets=rows.map(row=>row.map(lamp=>({...lamp,floor:-1,end:false})))
for(const strip of workStrips){
  if(strip.number!==sockets.length||strip.number>15)throw Error('Task light circuit mismatch')
  sockets.push(strip.lamps.map(({u:x,h:y,d:z,width,reach,flux,end,floor})=>
    ({x,y,z,width,throw:reach,flux,end,floor,mount:0,recess:false})))
}
const marketTints=workStrips.map(({number,rgb})=>'if(id=='+number+')tint=vec3('+rgb+');').join('\n  ')
const lamps=sockets.flat()
const values=(a:number[])=>a.map(v=>v.toFixed(5)).join(',')
const spans=sockets.map(row=>{
  return 'ivec2('+lamps.indexOf(row[0])+','+row.length+')'
})
const emitters=lamps.map(({x,y,z,width})=>
  'vec4('+values([x,y,z-.007,width*.5-.029])+')')
const cones=lamps.map(q=>
  'vec4('+values([1/q.throw,q.flux,q.floor,q.end?1:0])+')')

export const serviceTaskGLSL=String.raw`
const ivec2 serviceSpan[${spans.length}]=ivec2[${spans.length}](${spans.join(',')});
const vec4 serviceLamp[${lamps.length}]=vec4[${lamps.length}](${emitters.join(',')});
const vec4 serviceCone[${lamps.length}]=vec4[${lamps.length}](${cones.join(',')});

// A linear diffuser seen from the object, with a cut-off at the front
// of its hood. The reach is shortened at the next solid shelf. Use the
// broad residual of the reflector on near-vertical faces and let the
// machined lips catch the substantially narrower direct reflection.
vec2 serviceFall(vec3 p,vec3 n,vec4 lamp,vec2 focus){
  vec3 d=lamp.xyz-p;
  d.x-=clamp(d.x,-lamp.w,lamp.w);
  float dy=d.y*focus.x;
  if(dy<=0.||dy>=1.||d.z<-.018||d.z>.985)return vec2(0.);
  float side=abs(d.x)/(.083+.436*d.y+.195*d.z);
  float mask=(1.-smoothstep(.21,1.,side))*(1.-smoothstep(.426,1.,dy));
  mask*=smoothstep(-.018,.021,d.z)*smoothstep(0.,.033,d.y);
  mask*=1.-smoothstep(.299+.35*d.y,.476+.45*d.y,d.z);
  if(mask<=.001)return vec2(0.);
  float power=focus.y*mask/(1.+.33*d.y*d.y+.95*d.z*d.z);
  vec3 ray=d*inversesqrt(dot(d,d)+.0018);
  float incident=max(0.,dot(ray,n));
  // A low, broad return in the hood separates the dry edges of the
  // cast ribs from the shadow below. Keep downward faces sheltered.
  float wash=.73*incident+.392*max(0.,n.z)*smoothstep(-.93,-.31,n.y);
  float glint=max(0.,dot(n,normalize(ray+vec3(0.,0.,1.))));
  glint*=glint;
  glint*=glint;
  glint*=glint;
  return vec2(wash,incident*glint)*power;
}

void serviceTask(vec2 uv,vec3 look,inout vec3 radiance){
  float evening=1.-smoothstep(-.106,.176,citySun.y);
  if(evening<=0.)return;
  int id=int(floor(fract(-uv.y)*16.));
  if(id>=${spans.length})return;
  vec3 tint=id<3?vec3(1.,.852,.654):(id<6?vec3(.868,.945,1.):vec3(1.,.791,.563));
  ${marketTints}
  #ifdef CITY_COVER
    // The deferred scene amplifies emissive surfaces at night. Meter
    // the reflector and the diffuser in the same local units as the
    // gallery lighting and undo that gain before writing the plate.
    evening/=max(1.,citySun.w);
  #endif
  if(uv.y< -49.){
    // The prism is brightest on its underside. Its front edge stays
    // readable against the cage without masquerading as a road flare.
    float beam=.756+.695*max(0.,-normalize(lumenN).y);
    radiance=pack(unpack(radiance)+tint*(beam*evening));
    return;
  }
  vec3 normal=normalize(lumenN);
  if(id<${rows.length}&&(lumenP.z<-.19||normal.z<0.))return;
  ivec2 row=serviceSpan[id];
  vec2 field=vec2(0.);
  for(int i=0;i<${Math.max(...sockets.map(row=>row.length))};i++){
    if(i>=row.y)break;
    int j=row.x+i;
    vec4 cone=serviceCone[j];
    vec3 p=lumenP,n=normal;
    if(id>=${rows.length}){
      if(p.y<cone.z)continue;
      if(cone.w>.5){
        p=vec3(-p.z,p.y,p.x);
        n=vec3(-n.z,n.y,n.x);
      }
      if(n.z<0.)continue;
    }
    field+=serviceFall(p,n,serviceLamp[j],cone.xy);
  }
  if(field.x<.001)return;
  // Preserve the baked pigment, brushed stock and existing mechanical
  // shadows. The thin glint picks out a bevel without washing out ink.
  float rim=1.-clamp(abs(dot(look,normalize(vNormalW))),0.,1.);
  float satin=(1.-lumenBase.a)*(.17+.83*lumenMeta.r);
  float edge=satin*(.197*field.y+.061*rim*rim*field.x);
  vec3 paint=lumenBase.rgb*lumenBase.rgb;
  vec3 bounce=min(field.x,1.28)*paint*mix(.69,1.16,lumenMeta.b)+edge;
  radiance=pack(unpack(radiance)+evening*tint*bounce);
}
`
