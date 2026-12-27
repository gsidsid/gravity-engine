import { spillDefinitions } from '../media/spill'

export const cityDefinitions=spillDefinitions+String.raw`
#ifdef CITY_COVER
uniform sampler2D citySurvey;
uniform sampler2D cityRoofs;

#ifdef DIFFUSE
// Babylon declares the view direction and its fragment output in main.
void cityTop(vec2 uv,vec2 at,vec2 street,vec3 look,inout vec3 radiance){
  // Structural blocks and rooftop terraces use metric coordinates in
  // the same local frame as the nearby streets. Carry street widths
  // through the handover instead of painting stretched markings on top.
  vec2 px=max(fwidth(street),vec2(.25));
  // Coordinate bands are disjoint but have identical partial derivatives.
  // Compute them in uniform flow. Limit the mip tail where one texel
  // could otherwise combine a blank utility wall with the next bay.
  vec2 st=vec2((uv.x+1.46)/.43,-uv.y-32.);
  vec2 ds=dFdx(st),dt=dFdy(st);
  vec2 atlas=vec2(textureSize(cityRoofs,0));
  float broad=max(length(ds*atlas),length(dt*atlas));
  float shrink=min(1.,5.8/max(.01,broad));
  ds*=shrink;dt*=shrink;
  #ifdef PORT_FACE
  // The UV atlas stays available for joints, stencil lettering and
  // weathering. Only dedicated roof faces carry a negative fitted height.
  // One texel of the relief field covers roughly a metre of occupied deck.
  vec2 deck=vec2(fitted.x,fract(-fitted.y));
  vec2 ddx=dFdx(deck),ddy=dFdy(deck);
  float pixels=max(length(ddx*atlas),length(ddy*atlas));
  float keep=min(1.,4.1/max(.01,pixels));
  if(fitted.y< -1.9 && fitted.y> -4.26 && fitted.z>=64.){
    float tier=floor(-fitted.y)-2.;
    vec4 form=textureGrad(cityRoofs,deck+vec2(0.,.75),ddx*keep,ddy*keep);
    float delta=dot(form.xy,vec2(6528.,25.5))-componentP.y;
    // Under a suspended walkway or an open corner, never project the
    // silhouette from a higher storey onto the sheltered floor.
    float valid=(1.-smoothstep(1.5,5.8,abs(delta)))*smoothstep(.35,1.4,componentP.y);
    float shelter=valid*form.b;
    float slope=1.-smoothstep(.6,2.9,pixels);
    float grit=siteNoise(at*.137+siteP.y*.032);
    float weather=siteNoise(at*vec2(.034,.066)+grit*.26);
    float edge=clamp(shelter*1.32+.28*max(0.,delta)*valid,0.,1.);
    float residue=smoothstep(.38,.83,.47*grit+.39*weather+.27*edge);
    float ice=portClimate==1.?1.:0., sand=portClimate==2.?1.:0.;
    vec3 deposit=mix(vec3(.259,.276,.248),vec3(.63,.454,.315),sand);
    deposit=mix(deposit,vec3(.709,.794,.827),ice);
    // At approach distance retain the real skylights, extractors and
    // planted beds from the more detailed drawing under the same weather.
    if(tier<.5){
      vec4 top=textureGrad(cityRoofs,deck,ddx*keep,ddy*keep);
      float material=valid*(.53+.32*form.a);
      lumenBase.rgb=mix(lumenBase.rgb,top.rgb,material);
      lumenBase.a=mix(lumenBase.a,.245,valid*form.a);
      lumenMeta.r=mix(lumenMeta.r,.61,valid*form.a);
    }
    float fade=valid*slope*(.094+.17*sand+.13*ice);
    vec3 pigment=mix(lumenBase.rgb,deposit,fade*residue*(1.-form.a));
    lumenBase.rgb=pigment*(1.+slope*(.114*(weather-.53)+.077*(grit-.5))-.095*edge);
    lumenBase.a=clamp(lumenBase.a+fade*(residue-.48)*.49,.055,.98);
    lumenMeta.b*=1.-.49*edge;
  }else
  #endif
  if(uv.y< -35.9&&uv.y> -36.1&&uv.x<-.5){
    vec2 lane=1.-smoothstep(-px*.68,px*.68,abs(street)-vec2(7.7,10.));
    float road=max(lane.x,lane.y);
    float shelter=siteNoise(at*.00112);
    vec3 base=portClimate==2.?vec3(.359,.288,.254):vec3(.311,.336,.341);
    if(portClimate==1.)base=mix(base,vec3(.624,.675,.703),.36+.42*shelter);
    lumenBase.rgb=mix(base,vec3(.202,.219,.227),road);
    lumenMeta.b*=.8;
  }else if(uv.y< -33.99&&uv.y> -35.01&&uv.x<-.5){
    vec4 elevation=textureGrad(cityRoofs,st-vec2(0.,2.),ds,dt);
    float pane=elevation.a;
    // A shared night shift for a run of rooms. Blend use across a full
    // district at subpixel scale instead of flashing on each camera move.
    float dusk=1.-smoothstep(-.11,.24,citySun.y);
    float streetKey=siteNoise(at*.0057);
    vec2 circuit=vec2(dot(at,vec2(.047,.054)),siteP.y*.139);
    float live=siteNoise(circuit+streetKey*.53);
    live=mix(smoothstep(.29,.76,live),.5,smoothstep(7.,23.,broad));
    float load=.25+.68*live+.24*streetKey;
    vec3 hue=mix(vec3(1.,.67,.36),vec3(.68,.86,1.),smoothstep(.16,.86,streetKey));
    float sky=dot(normalize(vNormalW),look);
    float rim=pow(1.-min(1.,abs(sky)),4.);
    vec3 light=hue*load*(.014+.065*dusk)*(1.-rim*.81);
    radiance=pack(unpack(radiance)+light*pane);
    // Use continuous coverage in the G-buffer. The same sky, sun,
    // haze, reflected scene and street shadows illuminate near façades.
    lumenBase.rgb=mix(elevation.rgb,lumenBase.rgb,.095)*(.9+.16*streetKey);
    lumenBase.a=mix(.68,.104,pane);
    lumenMeta.r=mix(.086,.89,pane);
    lumenMeta.b*=.88+.12*pane;
  }else if(uv.y< -31.99&&uv.y> -33.01&&uv.x<-.5){
    vec4 top=textureGrad(cityRoofs,st,ds,dt);
    // Worn roofing, heat plumes and wind exposure vary over the block,
    // even when two frontages specify matching structures and materials.
    float exposure=siteNoise(at*vec2(.00082,.00133));
    float local=siteNoise(at*vec2(.0041,.0073));
    float wind=siteNoise(vec2(dot(at,vec2(.014,.008)),dot(at,vec2(-.0016,.0029))));
    vec3 skin=top.rgb*(.77+.22*exposure+.13*local);
    float loose=smoothstep(.31,.79,.39*exposure+.41*local+.2*wind);
    if(portClimate==1.)skin=mix(skin,vec3(.784,.835,.873),.7*loose*top.a);
    else if(portClimate==2.)skin=mix(skin,vec3(.682,.486,.336),.42*loose);
    else skin=mix(skin,vec3(.415,.476,.433),.11*loose);
    lumenBase.rgb=mix(skin,lumenBase.rgb,.15);
    lumenBase.a=mix(.59,.88,loose);
    lumenMeta.b*=top.a;
  }
}
#endif


// Each pair encodes decimetres above the lowest surveyed basin. Decoding is
// linear, so hardware filtering of the four bytes preserves metric height.
vec2 cityLevels(vec2 pos,vec4 page,float row) {
  vec2 uv=(pos-page.xy)*page.z+.5;
  if(max(abs(uv.x-.5),abs(uv.y-.5))>.498)return vec2(-512.);
  vec4 h=texture2D(citySurvey,vec2(uv.x,(uv.y+row)/3.));
  return vec2(dot(h.rg,vec2(6528.,25.5)),dot(h.ba,vec2(6528.,25.5)))-512.;
}
float cityCover(vec2 levels,float height,float softness){
  return smoothstep(-softness,softness,levels.x-height)*smoothstep(-softness,softness,height-levels.y);
}
float cityWell(vec2 offset,vec3 p,vec4 page,float row){
  vec2 h=cityLevels(p.xz+offset,page,row);
  float r=length(offset);
  // A taller opposite wall subtends a larger solid angle. A colonnade
  // overhead leaves the ground floor facing a much brighter opening.
  vec2 angle=clamp(h-p.y,0.,1.e4);
  angle*=inversesqrt(angle*angle+r*r);
  return angle.x-angle.y;
}
float cityEdge(vec4 page,vec2 xz){
  vec2 uv=abs(xz-page.xy)*page.z;
  return page.z>0.?max(uv.x,uv.y):1.;
}
void cityLight(vec3 point,vec3 normal) {
  vec4 page=canopyNear;
  float row=0., edge=cityEdge(page,point.xz);
  if(edge>.43){page=canopyMid;row=1.;edge=cityEdge(page,point.xz);}
  if(edge>.43){page=canopyFar;row=2.;edge=cityEdge(page,point.xz);}
  if(edge>.49)return;
  float fade=1.-smoothstep(.39,.49,edge);
  float pitch=page.w;
  vec3 p=point+normal*(pitch*.78+1.45);
  vec2 axis=vec2(.933,.36)*(pitch*1.21+23.);
  vec2 side=vec2(-axis.y,axis.x);
  float well=cityWell(axis,p,page,row)+cityWell(-axis,p,page,row)+
             cityWell(side,p,page,row)+cityWell(-side,p,page,row);
  // A suspended street restricts the sky without blacking out open sides.
  vec2 cap=cityLevels(p.xz,page,row);
  float roof=smoothstep(p.y,p.y+6.,cap.y)*smoothstep(p.y+5.,p.y+12.,cap.x);
  float shade=0.;
  vec3 sun=normalize(citySun.xyz);
  if(sun.y>.008&&dot(sun,normal)>-.05){
    float t=3.5+pitch*1.07;
    for(int i=0;i<12;i++){
      vec3 at=p+sun*t;
      float softness=pitch*.49+t*.036+1.;
      float mask=cityCover(cityLevels(at.xz,page,row),at.y,softness);
      shade=max(shade,mask*(1.-smoothstep(390.,1480.,t)));
      if(shade>.985||t>1370.)break;
      t=t*1.47+pitch*.94+2.1;
    }
  }
  // Other lights remain live. Only the sun and diffuse sky lose energy.
  float weight=fade*mix(1.,.48,smoothstep(10.,80.,pitch));
  float depth=clamp(well*.225+roof*.55,0.,1.);
  lumenMeta.g*=1.-weight*.94*shade;
  lumenMeta.b*=1.-weight*.59*depth;
}
#endif
`
export const cityApply=String.raw`
#ifdef CITY_COVER
{
  vec3 nCity=normalize(vNormalW);
  if(dot(nCity,viewDirectionW)<0.)nCity=-nCity;
  #ifdef DIFFUSE
    cityTop(vDiffuseUV,siteP.xz,lumenP.xz,viewDirectionW,gl_FragColor.rgb);
  #endif
  cityLight(siteP,nCity);
  projectionSpill(siteP,nCity,viewDirectionW,gl_FragColor.rgb);
}
#endif
`
