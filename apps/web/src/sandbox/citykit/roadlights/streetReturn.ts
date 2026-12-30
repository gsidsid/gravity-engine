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
        float bed=.353*low+.227*(1.-broadBed)+.194*grit+.125*grain+.101*fine;
        // Snow on a cleared street feeds a thin film between the
        // exposed chips as it melts. The curb bank is applied later.
        // Use the surveyed deck, never the apron or the land below it.
        float thaw=yard>.5&&abs(ward.y)<.24&&fall.z>.0&&(walk.z>0.||deiced)
          ?smoothstep(.22,.64,wetness)*(1.-smoothstep(.68,.94,wetness)):0.;
        float surfaceWet=wetness+thaw*max(0.,.895-wetness);
        float threshold=.722-.242*smoothstep(.24,.98,surfaceWet);
        bed+=.154*seams.x-.123*seams.y+.081*seams.z;
        float deposit=smoothstep(threshold-.058,threshold+.051,bed);
        float glaze=level*rainAccess*localCeiling.w*(1.-smoothstep(66.,120.,distanceM))
          *smoothstep(.17,.81,surfaceWet)*min(1.,damp*(1.4+.39*thaw));
        // The finest chips disappear at a grazing angle before the
        // shallow banks disappear. This term changes both the base
        // pigment and the breadth of the reflected image.
        float pitch=px*inversesqrt(max(.101,abs(dot(N,V))));
        float range=1.-smoothstep(.008,.042,pitch);
        float flake=range*(value(uv*29.6+vec2(-17.,5.))-.5);
        float stoneTop=smoothstep(.379,.681,grain*.48+grit*.283+.237*fine+.209*flake);
        float clear=mix(.232,.104,deposit)*(.81+.392*stoneTop);
        float dryJoint=seams.y*glaze;
        rough=mix(rough,min(rough,clear),glaze*(1.-seams.y));
        rough=mix(rough,max(.32,rough),dryJoint);
        albedo*=1.-(.113*seams.x+.16*seams.y)*glaze;
        float porousEdge=(1.-.748*deposit)*glaze;
        albedo*=1.+porousEdge*(.58*(stoneTop-.34)+.328*flake);
        // Keep the salt, wheel-polish and ironwork relief in the thin
        // film. Only the centre of a standing puddle levels it entirely.
        float press=smoothstep(.921,.995,n.y)*glaze;
        vec2 distortion=vec2(grain-.5,grit-.5)*(.048-.034*deposit);
        distortion+=vec2(flake,fine-.5)*(.026-.018*deposit);
        vec3 restored=normalize(mix(n,vec3(0.,1.,0.),press*(.17+.598*deposit))+
            vec3(distortion.x,0.,distortion.y)*press);
        N=normalize(restored*turn);
        float standing=smoothstep(threshold+.065,threshold+.158,bed);
        pool=mix(pool,standing*glaze*(1.-seams.y),level);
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

// The filtered paths describe the energy crossing a patch of road.
// Aggregate peaks pierce the film in that patch. Recover the distribution
// at the receiving pixel with the same site normal and water roughness
// as the physical ray. Fade below two samples per piece of grit.
float roadLustre(vec2 site, vec3 N, float rough, float nv, float pitch){
  float close=1.-smoothstep(.024,.071,pitch);
  float tiny=1.-smoothstep(.005,.017,pitch);
  float fraction=smoothstep(.104,.259,rough);
  float peak=1.-smoothstep(.068,.146,rough);
  float wear=.5;
  if(close>.0){
    vec2 u=mat2(.81,.5864,-.5864,.81)*site;
    float coarse=value(u*10.53+3.6);
    float stone=value(site*24.6+vec2(0.,7.13));
    float chip=0.;
    if(tiny>.0)chip=(value(u*51.84+vec2(3.,9.))-.5)*tiny;
    wear+=close*(.47*(coarse-.5)+.67*(stone-.5)+.52*chip);
  }
  float grit=smoothstep(.367,.706,wear);
  float bank=smoothstep(.078,.193,rough)*(1.-smoothstep(.335,.438,rough));
  float facing=1.-smoothstep(.002,.041,length(N.xz));
  // Keep the continuous highlights in pools. Raised, porous shoulders
  // favour the diffuse lobe even at near-grazing angles.
  float body=mix(.893,1.46,peak)-.268*fraction;
  float breaks=(grit-.426)*(.709*bank+.103*peak)*close;
  return clamp(body+breaks+bank*.22*(facing-.5)*(1.-nv),.204,1.61);
}

float streetContact(ivec2 q,vec3 N,float depth,int receiver,highp sampler2D surfaces){
  // Only the presentation cars carry motion frame 31 together with
  // the heated bit. All three display stands have a heated deck.
  // Ordinary street taps do not need another material lookup.
  bool stand=receiver==7&&N.y>.78;
  vec3 origin=viewRay((vec2(q)+.5)/full)*depth;
  vec3 n=transpose(mat3(observer))*N;
  float pitch=2.*lens.y*depth/full.y;
  // Two centimetres is already the width of a furniture glide. At
  // arm's length a 4 cm first ring misses the entire contact patch.
  // Keep a separate horizon there, and one under the bench or vehicle.
  // Use physical depth differences. The foot of a wall across the street
  // must not leak a shadow through a near window reveal or a chair leg.
  float nearField=1.-smoothstep(.008,.027,pitch);
  float radius=clamp(.173/pitch,3.2,31.);
  float base=clamp(.021/pitch,1.33,4.4);
  float fine=0.,broad=0.;
  vec2 axis=vec2(.966,.25855);
  for(int i=0;i<6;i++){
    float rim=0.,cover=0.;
    for(int j=0;j<3;j++){
      if(j==2&&nearField<=.0)break;
      float reach=j==0?base:j==1?radius:min(42.,2.09*radius);
      // Interpolate between the concentrated inner ring and the larger
      // shadow that reaches under the furniture. Offset adjacent rings
      // by half a sector. Fixed taps stay stable while the camera moves.
      vec2 arm=j==1?mat2(.8660254,.5,-.5,.8660254)*axis:axis;
      ivec2 tap=q+ivec2(round(arm*reach));
      if(any(lessThan(tap,ivec2(0)))||any(greaterThanEqual(tap,ivec2(full))))continue;
      float z=metres(texelFetch(depthMap,tap,0).r);
      vec3 d=viewRay((vec2(tap)+.5)/full)*z-origin;
      float r2=dot(d,d);
      float facing=dot(n,d)-max(.0012,pitch*.118);
      float side=max(0.,facing*inversesqrt(r2+1.e-7)-.107);
      float dist=1.-smoothstep(.007,.205+.292*nearField,r2);
      if(stand&&side>0.&&dist>0.){
        // A parked vehicle already casts a continuous analytic shadow
        // from the tray and all four loaded tyres. Repeating its sharp
        // silhouette at each screen-space horizon paints a second
        // bumper onto the floor. Keep a short contact for the loaded
        // rubber itself. The broader penumbra follows the actual axles.
        if(texelFetch(surfaces,tap,0).a>254.5/255.){
          float foot=(1.-smoothstep(.017,.053,facing))*(1.-smoothstep(.0025,.014,r2));
          side*=.011+.61*foot;
        }
      }
      if(j==0)rim=side*(1.-smoothstep(.0016,.066,r2));
      cover=max(cover,side*dist*(j==2?.69*nearField:1.));
    }
    fine+=rim;
    broad+=cover;
    axis=mat2(.5,.8660254,-.8660254,.5)*axis;
  }
  float reduction=.258*broad+.157*fine*nearField;
  return 1.-min(.817,reduction);
}

// A depth-only survey has no independently drawn traffic shadow.
float streetContact(ivec2 q,vec3 N,float depth){
  return streetContact(q,N,depth,0,depthMap);
}
`
