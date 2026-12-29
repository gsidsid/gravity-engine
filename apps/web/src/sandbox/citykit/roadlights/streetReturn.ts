// The road is porous. Water in the depressions between pieces of
// aggregate begins to reflect long before it forms a standing pool.
// Work in site coordinates so the banks cannot swim with the eye.
export const wetFinish = String.raw`
      bool paving=localCeiling.w>0.&&body==0&&distanceM<120.&&level>.01&&
        (deiced||abs(ward.y)<.67);
      if(paving){
        vec2 uv=at.xz;
        float broadBed=smoothed(uv*.219+vec2(.43,2.74));
        float grit=smoothed(uv*3.21+vec2(5.03,7.41));
        float stone=smoothed(uv*15.6-vec2(1.43,.789));
        float grain=mix(.5,stone,1.-smoothstep(.012,.076,px));
        // Fractured margins and a relatively narrow, smoother centre.
        // A drain or expansion joint still keeps its embossed normal.
        float bed=.42*low+.24*(1.-broadBed)+.19*grit+.15*grain;
        float threshold=.704-.261*smoothstep(.24,.98,wetness);
        float deposit=smoothstep(threshold-.102,threshold+.075,bed);
        float glaze=level*ward.x*localCeiling.w*(1.-smoothstep(66.,120.,distanceM))
          *smoothstep(.17,.81,wetness)*min(1.,damp*1.4);
        float tongue=smoothstep(.34,.69,grit*.541+fine*.248+grain*.211);
        float clear=mix(.273,.133,deposit)*mix(.81,1.16,tongue);
        rough=mix(rough,min(rough,clear),glaze);
        // Water softens the steepest small facets but does not erase the
        // chiselled edge of a kerb. It also makes the variation in height
        // visible in long neon reflections.
        float press=smoothstep(.921,.995,n.y)*glaze;
        vec2 distortion=vec2(grain-.5,grit-.5)*(.037-.026*deposit);
        vec3 restored=normalize(mix(n,vec3(0.,1.,0.),press*(.30+.54*deposit))+
            vec3(distortion.x,0.,distortion.y)*press);
        N=normalize(restored*turn);
        // Standing water is patchier than the film and dries sooner.
        float standing=smoothstep(threshold+.139,threshold+.204,bed);
        pool=mix(pool,standing*glaze,level);
      }
`

// A specular ray can see a sign, a column or a car that was instanced
// after the static trace tree. Only accept a front crossing with a
// consistent depth. The original scene ray fills the rest of the lobe.
export const streetMirror = String.raw`
vec2 streetUV(vec3 v){return (v.xy/(-v.z)/lens.xy-lens.zw)*.5+.5;}
vec4 localReturn(vec3 origin,vec3 ray,float distanceM,float rough,bool road){
  mat3 back=transpose(mat3(observer));
  vec3 a=back*(origin-observer[3].xyz),b=back*ray;
  float start=road?.064:.026;
  float last=start;
  float reach=road?clamp(22.+distanceM*2.8,30.,92.):clamp(7.1+distanceM*.94,9.,27.);
  // Quadratic spacing spends the early steps under the car and near
  // the kerb. Once a crossing is bracketed, solve the reflecting face
  // in the camera frame, without projecting the light through a wall.
  const int steps=13;
  for(int j=1;j<=steps;j++){
    float u=float(j)/float(steps);
    float travel=start+reach*u*u*(.44+.56*u);
    vec3 v=a+b*travel;
    if(v.z> -clip.x*1.12)return vec4(0.);
    vec2 st=streetUV(v);
    if(any(lessThan(st,vec2(0.)))||any(greaterThanEqual(st,vec2(1.))))return vec4(0.);
    ivec2 tap=ivec2(st*full);
    float surface=metres(texelFetch(depthMap,tap,0).r);
    float gap=-v.z-surface;
    if(gap<.005+.0012*surface){last=travel;continue;}
    if(gap>.15+2.5*(travel-last))return vec4(0.);
    float lo=last,hi=travel;
    for(int k=0;k<3;k++){
      float t=(lo+hi)*.5;
      v=a+b*t;
      tap=ivec2(streetUV(v)*full);
      surface=metres(texelFetch(depthMap,tap,0).r);
      if(-v.z>surface)hi=t;else lo=t;
    }
    v=a+b*hi;
    tap=ivec2(streetUV(v)*full);
    surface=metres(texelFetch(depthMap,tap,0).r);
    vec3 hitNormal=back*normalOf(texelFetch(surfaceNormal,tap,0));
    float facing=dot(b,hitNormal);
    if(facing>-.029)return vec4(0.);
    float t=dot(viewRay((vec2(tap)+.5)/full)*surface-a,hitNormal)/facing;
    if(t<lo-.065-.004*surface||t>hi+.09+.006*surface||t<start)return vec4(0.);
    v=a+b*t;
    if(v.z> -clip.x*1.12)return vec4(0.);
    st=streetUV(v);
    vec2 edge=min(st,1.-st);
    if(any(lessThan(edge*full,vec2(3.))))return vec4(0.);
    tap=ivec2(st*full);
    float residual=abs(metres(texelFetch(depthMap,tap,0).r)+v.z);
    float fit=1.-smoothstep(.016+.002*surface,.105+.012*surface,residual);
    if(fit<=0.)return vec4(0.);
    vec4 info=texelFetch(surfaceMeta,tap,0);
    int type=int(info.a*255.+.5)&7;
    vec4 bulb=texelFetch(emission,tap,0);
    if(type==0||type==5||bulb.a>.5)return vec4(0.);
    vec3 normal=normalOf(texelFetch(surfaceNormal,tap,0));
    vec3 albedo=texelFetch(surfaceBase,tap,0).rgb;
    vec3 indirect=skyGain*skyward(normalize(normal+vec3(0.,.35,0.)),skyMips-1.)*(.42+.3*max(0.,normal.y))*info.b;
    vec3 incoming=albedo*albedo*(indirect+.3183*sunLight*max(0.,dot(normal,sunward))*info.g);
    // Resolve narrow lettering in linear light. Reject the opposite
    // pavement beyond a silhouette rather than borrow its colour.
    vec3 bright=unpack(bulb.rgb);
    float total=1.;
    int wide=road&&rough>.113?2:1;
    for(int n=0;n<4;n++){
      ivec2 c=tap+wide*ivec2(n==0?-1:n==1?1:0,n==2?-1:n==3?1:0);
      vec4 m=texelFetch(emission,c,0);
      if(m.a>.5||abs(metres(texelFetch(depthMap,c,0).r)+v.z)>.12+.017*surface)continue;
      bright+=unpack(m.rgb)*.49;
      total+=.49;
    }
    incoming+=bright*(type==4?.04:kindled)/total;
    float rim=smoothstep(0.,.067,min(edge.x,edge.y));
    return vec4(incoming,fit*rim*(1.-smoothstep(.64,1.,travel/reach)));
  }
  return vec4(0.);
}
`

// A tyre, kick plate or step can occupy less than the footprint of a
// filtered path. Evaluate short-range visibility in the receiving plane
// at full resolution. Reconstruct relative positions in the view frame
// to retain millimetres far out on the chart. No contact from the sky
// or from a foreground silhouette several metres closer to the eye.
export const streetRelief = String.raw`
float streetContact(ivec2 q,vec3 N,float depth){
  vec3 origin=viewRay((vec2(q)+.5)/full)*depth;
  vec3 n=transpose(mat3(observer))*N;
  float pitch=2.*lens.y*depth/full.y;
  float radius=clamp(.17/pitch,3.2,28.);
  float sum=0.;
  vec2 axis=vec2(.9797959,.2);
  for(int i=0;i<6;i++){
    float horizon=0.;
    for(int j=0;j<2;j++){
      float reach=j==0?max(1.45,radius*.228):radius;
      ivec2 tap=q+ivec2(round(axis*reach));
      if(any(lessThan(tap,ivec2(0)))||any(greaterThanEqual(tap,ivec2(full))))continue;
      float z=metres(texelFetch(depthMap,tap,0).r);
      vec3 d=viewRay((vec2(tap)+.5)/full)*z-origin;
      float r2=dot(d,d);
      float side=max(0.,dot(n,d)-max(.0013,pitch*.108))*inversesqrt(r2+1.e-7);
      float close=1.-smoothstep(.005,.186,r2);
      horizon=max(horizon,close*max(0.,side-.093));
    }
    sum+=horizon;
    axis=mat2(.5,.8660254,-.8660254,.5)*axis;
  }
  return 1.-min(.74,.277*sum);
}
`
