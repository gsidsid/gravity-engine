// Optical centres in metres from the passenger datum. Each side has a
// cross-light in the approach mast, one in the rear mast and a return
// over the service road from the outer cheek of the boarding canopy.
// The asymmetric canopy has a shorter east wing.
export const banks = {
  rear: [316.19, 16.81, 220.592],
  lead: [316.19, 23.81, 493.434],
  west: [43.659, 14.38, 278.24],
  east: [37.769, 14.38, 278.24],
} as const

const source = (pos: readonly number[]) => 'vec3(' + pos.map(v => v.toFixed(3)).join(',') + ')'

// These stadium optics throw further than a street lamp. Evaluate their
// fixed distributions on the terminal itself, independent of the camera's
// small moving list of practical lights. Light enters the normal exposure,
// atmospheric extinction and bloom path along with the existing emitters.
export const deckDefinitions = String.raw`
#ifdef CITY_COVER
float deckPool(vec2 q){
  float r=dot(q,q);
  float edge=max(0.,1.-r);
  return edge*edge/(1.+2.6*r);
}
// Soft square cutoff under the visor, asymmetric fan in plan. Power
// represents a bank of individually aimed lamps, with near-field rolloff
// to keep the support and pavement directly below out of the hot spot.
vec2 deckBank(vec3 delta,vec3 n,vec3 ray,vec2 aim,float power,float polish){
  float r2=dot(delta,delta);
  vec3 toward=delta*inversesqrt(max(.01,r2));
  float field=smoothstep(.13,.91,dot(aim,toward.xz));
  field*=smoothstep(.009,.085,toward.y)*(1.-smoothstep(.345,.756,toward.y));
  float face=max(0.,dot(toward,n));
  float lobe=max(0.,dot(toward,ray));
  float gloss=exp2((lobe-1.)*(12.+236.*polish*polish));
  return vec2(.031+face,gloss*face)*field*(power/(r2+7200.));
}
void terminalFlood(vec3 point,vec3 normal,vec3 look,inout vec3 radiance){
  if(terminalOrigin.w==0.||citySun.y>.19)return;
  // siteP is the original survey coordinate, before the vertex follows
  // the curvature of the planet. Each gate faces either east or west.
  vec3 rel=point-terminalOrigin.xyz;
  if(abs(rel.z)>338.||rel.y< -48.||rel.y>51.)return;
  float s=terminalOrigin.w;
  vec3 p=vec3(-s*rel.z,rel.y,s*rel.x);
  if(p.z<129.||p.z>539.)return;
  bool west=p.x<0.;
  float signX=west?s:-s;
  p.x=abs(p.x);
  vec3 n=vec3(signX*normal.z,normal.y,s*normal.x);
  vec3 v=vec3(signX*look.z,look.y,s*look.x);
  vec3 albedo=lumenBase.rgb*lumenBase.rgb;
  float polish=1.-lumenBase.a;
  float occlusion=.39+.61*lumenMeta.b;
  float night=1.-smoothstep(-.085,.19,citySun.y);
  // Warm low-glare light in blowing snow, neutral on oxide, cooler
  // discharge lamps over the Alpine apron. Amber denotes ground service.
  vec3 white=portClimate==1.?vec3(1.,.845,.62):
             portClimate==2.?vec3(.86,.96,1.):vec3(.761,.931,1.);
  vec3 work=vec3(1.,.65,.35);
  vec3 way=portClimate==1.?vec3(.68,.867,1.):
           portClimate==2.?vec3(1.,.804,.515):vec3(.485,1.,.857);
  vec3 energy=vec3(0.);
  if(p.y<-.024){
    // Recessed service gallery. The 13 front lintels and seven on each
    // cheek have a lit clerestory and a shorter amber downwash underneath.
    float front=538.-p.z,side=336.-p.x;
    if(min(front,side)>27.||p.z<160.)return;
    bool head=front<side;
    float spacing=head?618./13.:48.;
    float run=head?p.x:abs(p.z-349.);
    float slot=min(floor(run/spacing+.5),head?6.:3.);
    float u=run-slot*spacing;
    float depth=min(front,side);
    float reach=max(0.,head?run-309.:run-168.);
    float shield=1.-smoothstep(1.,13.,reach);
    float windows=deckPool(vec2(max(0.,abs(u)-spacing*.28)/12.,(p.y+8.11)/10.));
    float down=deckPool(vec2((u-1.)/22.,(p.y+30.)/15.));
    float brow=deckPool(vec2(max(0.,abs(u)-spacing*.19)/14.,(p.y+2.42)/4.5));
    float cap=1.-smoothstep(17.,26.,depth);
    energy=(white*(.072*windows+.103*brow)+work*.092*down)*albedo*cap*shield;
  }else{
    vec3 ray=reflect(-v,n);
    #ifdef DIFFUSE
      // Low-current phosphor in the cut identifiers and recessed prisms
      // in the driveways use the physical outlines of the surface inlay.
      if(p.y<.04){
        if(abs(vDiffuseUV.y+38.)<.1)energy+=albedo*.167;
        if(abs(vDiffuseUV.y+34.)<.1)energy+=albedo*.47;
      }
    #endif
    if(p.x>29.&&p.y<24.&&p.z>160.){
      vec2 back=deckBank(${source(banks.rear)}-p,n,ray,vec2(.665,-.747),4250.,polish);
      vec2 lead=deckBank(${source(banks.lead)}-p,n,ray,vec2(.659,.752),5180.,polish);
      vec3 returnHead=west?${source(banks.west)}:${source(banks.east)};
      vec2 fill=deckBank(returnHead-p,n,ray,vec2(-.908,-.419),3860.,polish);
      float mask=smoothstep(29.,63.,p.x);
      vec2 f=(lead+back+fill)*mask;
      float view=1.-clamp(dot(v,n),0.,1.);
      float sheen=(.035+.27*polish)*(.28+.72*view*view);
      energy+=white*(albedo*f.x+sheen*f.y);
      // Lenses along the plant wall and raised threshold markers. Keep
      // light from showing on the outside of the weather gallery.
      if(p.x>273.&&p.x<317.5&&p.y<7.){
        float z=p.z-347.;
        float pitch=z-16.881*clamp(floor(z/16.881+.5),-3.,3.);
        float plant=deckPool(vec2((p.x-315.)/31.,pitch/11.));
        energy+=way*.17*plant*albedo*(1.-smoothstep(5.,7.,p.y));
      }
      // Ground-facing lamps in the threshold units stand at x=158/234.
      vec2 q=vec2(abs(p.x-196.)-38.,p.z-519.);
      float threshold=deckPool(q/vec2(23.,33.));
      energy+=work*.13*threshold*albedo*(1.-smoothstep(.3,2.2,p.y));
    }
    if(p.x<124.&&p.z>160.&&p.y<14.){
      // The central wayfinding sign shields the check-in counters. Its
      // underside washes the departure threshold without lighting the roof.
      float belt=deckPool(vec2((p.x-14.2)/16.,max(0.,abs(p.z-227.)-54.)/21.));
      float bays=deckPool(vec2((p.x-24.815)/7.72,(abs(p.z-241.)-34.)/9.4));
      float throat=deckPool(vec2(max(0.,p.x-13.)/24.,(p.z-313.)/23.));
      float roof=1.-smoothstep(10.4,13.,p.y);
      energy+=albedo*(white*(.12*belt+.047*roof*belt)+work*.21*bays+
                      way*.178*throat)*roof;
      vec3 delta=vec3(min(p.x,17.),6.2,310.44)-p;
      vec2 q=deckBank(delta,n,ray,vec2(0.,-1.),460.,polish);
      energy+=white*(albedo*q.x+.098*q.y)*(1.-smoothstep(56.,121.,p.x));
    }
    if(p.z<238.){
      // Light from the receiving hall falls across the freight doors
      // and the marked pedestrian crossing on the back of each stand.
      float dock=deckPool(vec2((p.z-163.)/71.,max(0.,p.x-145.)/183.));
      float head=deckPool(vec2(max(0.,p.x-42.)/43.,(p.y-34.)/14.));
      energy+=albedo*(work*.113*dock*(1.-smoothstep(9.,21.,p.y))+
                       white*.123*head*(1.-smoothstep(147.,159.,p.z)));
    }
  }
  if(max(energy.r,max(energy.g,energy.b))>.00001)
    radiance=pack(unpack(radiance)+energy*night*occlusion);
}
#endif
`
