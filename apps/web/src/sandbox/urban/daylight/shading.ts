import { kerbFinish } from '../../citykit/roadlights/kerbFinish'
import { serviceTaskGLSL } from '../../citykit/streetside/servicesGlow'
import { counterGLSL } from '../../citykit/letterpress/reader'
import { transmission } from '../../citykit/companies/transmission'
import { posterHeight, posterWidth } from '../../citykit/companies/aperture'
import { spillDefinitions } from '../media/spill'
import { deckDefinitions } from '../admiralty/apron/flood'
import { shelter } from './shelter'
import { nightWindows } from '../../citykit/nightfall/scatter'

export const cityDefinitions=spillDefinitions+String.raw`
#ifdef CITY_COVER
uniform highp sampler2D citySurvey;
uniform sampler2D cityRoofs;
uniform sampler2D cityPosters;
uniform highp sampler2D cityDepth;
${shelter}
${deckDefinitions}
${nightWindows}

#ifdef DIFFUSE
${transmission}
${counterGLSL}
${serviceTaskGLSL}
// Keep the spill recorded on the roof plan in step with the window
// circuit below it. A small pool of light in a dark tar gutter and a
// bay of frosted glass must not both read as luminous panels.
vec3 readingLight(vec2 at){
  float district=siteNoise(at*.0046);
  float load=.4+.6*smoothstep(.21,.69,district);
  float cool=portClimate==2.?.28:.07;
  vec3 lamp=mix(vec3(1.,.632,.346),vec3(.481,.838,1.),cool+.66*smoothstep(.41,.86,district));
  return lamp*load*(.047+.953*(1.-smoothstep(-.106,.176,citySun.y)));
}
void roofBounce(vec2 at,float beam,float glass,float farView,inout vec3 radiance){
  if(beam<.003)return;
  vec3 paint=lumenBase.rgb*lumenBase.rgb;
  vec3 link=.19*paint+vec3(.013+.103*glass);
  radiance=pack(unpack(radiance)+readingLight(at)*link*beam*farView);
}
// Babylon declares the view direction and its fragment output in main.
void cityTop(vec2 uv,vec2 at,vec2 street,vec3 look,inout vec3 radiance){
  #ifndef CITY_SHAPES
  // Structural blocks and rooftop terraces use metric coordinates in
  // the same local frame as the nearby streets. Carry street widths
  // through the handover instead of painting stretched markings on top.
  vec2 px=max(fwidth(street),vec2(.25));
  // The pane uses the same optical print as its high-rise counterpart.
  // Explicit derivatives make the lettering stable through its mip levels.
  vec2 art=vec2((-uv.x-1.06)*2.5,-uv.y-40.);
  vec2 ax=dFdx(art),ay=dFdy(art);
  vec2 aperture=vec2((-uv.x-2.)*128.,(-uv.y-47.5)*64.);
  vec2 ux=dFdx(aperture),uy=dFdy(aperture);
  if(uv.y< -48.&&uv.y> -50.&&uv.x<-.5){
    serviceTask(uv,look,radiance);
    return;
  }
  if(uv.y< -47.&&uv.y> -48.&&uv.x<-.5){
    // A translucent safety pane, then baffles on the inner chord. The
    // long axis follows the actual joists on stepped and turned roofs.
    vec3 n=normalize(vNormalW);
    float face=abs(dot(look,n));
    vec3 ray=look-n*dot(look,n);
    vec3 east=dFdy(vPositionW)*ux.x-dFdx(vPositionW)*uy.x;
    vec3 span=cross(n,east);
    float s=sign(dot(cross(dFdx(vPositionW),dFdy(vPositionW)),n));
    float rafter=aperture.x-.46*s*dot(ray,span)*inversesqrt(max(1.e-16,dot(span,span)))/max(face,.28);
    float pitch=2.84;
    float foot=max(.038,max(abs(ux.x),abs(uy.x)));
    float line=abs(fract(rafter/pitch+.5)-.5)*pitch;
    float beam=mix(smoothstep(.076-foot*.5,.143+foot*.5,line),.914,smoothstep(.43,1.51,foot));
    float well=siteNoise(vec2(rafter*.152,aperture.y*.327));
    float gradient=.048+.062*well+.024*beam;
    vec3 bounce=readingLight(at)*gradient*(.38+.62*beam)*(1.-pow(1.-clamp(face,0.,1.),3.));
    radiance=pack(unpack(radiance)+bounce);
    lumenBase.a=mix(.157,.249,well);
    return;
  }
  // Commissioned articles only. One UV band holds three measured banks.
  // Keep lamps, glazed fixtures and the gallery floor on their own paths.
  if(uv.y< -51.&&uv.y> -52.&&uv.x<-.5){
    float bank=(-51.-uv.y)*3.;
    float key=fract(bank);
    vec3 illuminant=bank<1.?vec3(.803,1.,.964):(bank<2.?vec3(.972,.915,1.):vec3(1.,.838,.631));
    vec3 pigment=lumenBase.rgb*lumenBase.rgb;
    float metalness=clamp(lumenMeta.r,0.,1.);
    float roughness=clamp(lumenBase.a,.046,.991);
    float cavity=clamp(lumenMeta.b,0.,1.);
    // The two overhead strip lights form an elongated reflection high
    // on the shell. Use the actual reflected elevation, not the bearing
    // of the city. Cut the return at the lip of a shadowed recess.
    vec3 face=normalize(vNormalW);
    vec3 reflected=reflect(-look,face);
    float incidence=clamp(abs(dot(look,face)),0.,1.);
    float width=.08+.27*roughness;
    float image=1.-smoothstep(width*.24,width,abs(reflected.y-.772));
    float rim=(1.-incidence)*(1.-incidence);
    float polish=(1.-roughness)*(1.-roughness);
    vec3 fresnel=mix(vec3(.036),pigment,metalness);
    vec3 diffuse=pigment*(1.-.686*metalness)*(.016+key*(.132+.308*key));
    vec3 spec=fresnel*polish*key*(.096+.216*rim+image*.731);
    vec3 incident=illuminant*(diffuse+spec)*cavity;
    // The deferred resolve scales emissive pixels by frame.kindled.
    // Undo exactly that multiplier for this reflected contribution,
    // leaving pre-existing dots and work lights at their own exposure.
    radiance=pack(unpack(radiance)+incident/max(1.,citySun.w));
    return;
  }
  // Fixed gallery lights are evaluated against the article in its own
  // metric frame once, at assembly. Their irradiance stays on the
  // display at every instancing distance and on both sides of the glass.
  if(uv.y< -43.&&uv.y> -46.&&uv.x<-.5){
    float bank=floor(-uv.y)-43.;
    float key=fract(-uv.y);
    vec3 fill=bank<.5?vec3(.79,1.,.95):(bank<1.5?vec3(.94,.916,1.):vec3(1.,.874,.67));
    vec3 base=lumenBase.rgb;
    float rim=1.-clamp(abs(dot(normalize(vNormalW),look)),0.,1.);
    float polished=(1.-lumenBase.a)*lumenMeta.r;
    vec3 bounce=base*base*(.091+.77*key)+(.008+.094*rim*rim*polished)*key;
    radiance=pack(unpack(radiance)+fill*bounce);
    return;
  }
  if(art.y>=0.&&art.y<=1.&&uv.x<-.5){
    const vec2 stockSize=vec2(${posterWidth}.,${posterHeight}.);
    float span=max(length(ax*stockSize),length(ay*stockSize));
    float clipMip=min(1.,5./max(.001,span));
    vec4 plate=textureGrad(cityPosters,art,ax*clipMip,ay*clipMip);
    vec2 sheet=art*stockSize;
    float row=floor(sheet.y/256.);
    sheet.y-=256.*row;
    vec3 normal=normalize(vNormalW);
    float edge=1.-abs(dot(normal,look));
    float night=1.-smoothstep(-.12,.18,citySun.y);
    // Dot with the surveyed plane normal is constant over the whole
    // mount. Its two pieces agree even as the chart origin moves.
    vec2 ground=vec2(dot(normal.xz,cityFrame.xy),dot(normal.xz,cityFrame.zw));
    float phase=fract(dot(ground,at)*.0114+.179*row+.257*portClimate);
    vec3 led;
    if(sheet.x>1536.&&sheet.y>208.){
      led=counterPrint(sheet,plate,row,phase,portTime,span,night);
    }else if(sheet.x>1536.){
      float sub=step(104.,sheet.y);
      vec2 p=(sheet-vec2(1544.,8.+104.*sub))/vec2(496.,88.);
      led=neonType(plate,p,row,sub,phase,portTime,span,night);
    }else{
      bool tall=sheet.x>576.;
      vec2 p=tall?vec2((248.-sheet.y)/240.,(sheet.x-584.)/944.):(sheet-8.)/vec2(560.,240.);
      led=ledReel(plate,p,row,tall,phase,portTime,span,night);
    }
    float power=mix(.47,.84,night)*(1.-.76*pow(clamp(edge,0.,1.),4.));
    lumenBase.rgb=.037+.18*sqrt(max(vec3(0.),led));
    lumenBase.a=.143;
    lumenMeta.r=.684;
    radiance=pack(unpack(radiance)+led*power);
    return;
  }
  #endif
  // Coordinate bands are disjoint but have identical partial derivatives.
  // Compute them in uniform flow. Limit the mip tail where one texel
  // could otherwise combine a blank utility wall with the next bay.
  vec2 st=vec2((uv.x+1.46)/.43,-uv.y-32.);
  vec2 ds=dFdx(st),dt=dFdy(st);
  vec2 atlas=vec2(textureSize(cityRoofs,0));
  float broad=max(length(ds*atlas),length(dt*atlas));
  float shrink=min(1.,5.8/max(.01,broad));
  ds*=shrink;dt*=shrink;
  #ifndef CITY_SHAPES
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
    float shelter=valid*min(1.,2.*form.b);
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
    vec4 top=textureGrad(cityRoofs,deck,ddx*keep,ddy*keep);
    if(tier<.5){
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
    float glazed=tier<.5?smoothstep(.65,.99,form.a):0.;
    roofBounce(at,top.a*valid,glazed,tier<.5?1.:.74,radiance);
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
  }else
  #endif
  if(uv.y< -33.99&&uv.y> -35.01&&uv.x<-.5){
    vec4 elevation=textureGrad(cityRoofs,st-vec2(0.,2.),ds,dt);
    float pane=elevation.a;
    // A shared night shift for a run of rooms. Blend use across a full
    // district at subpixel scale instead of flashing on each camera move.
    float dusk=1.-smoothstep(-.11,.24,citySun.y);
    float streetKey=siteNoise(at*.0057);
    vec2 circuit=vec2(dot(at,vec2(.047,.054)),siteP.y*.139);
    float live=siteNoise(circuit+streetKey*.53);
    live=mix(smoothstep(.242,.708,live),.557,smoothstep(7.,23.,broad));
    float load=.25+.68*live+.24*streetKey;
    vec3 dayHue=mix(vec3(1.,.67,.36),vec3(.68,.86,1.),smoothstep(.16,.86,streetKey));
    vec3 hue=mix(dayHue,districtLamp(streetKey),dusk);
    float sky=dot(normalize(vNormalW),look);
    float rim=pow(1.-min(1.,abs(sky)),4.);
    vec3 light=hue*load*(.016+.096*dusk)*(1.-rim*.81);
    // At reduced detail the window and its stone reveal can share a
    // pixel. Recover only the surrounding opening area within this
    // elevation. Mip two stays inside its duplicated two-texel border.
    vec3 area=vec3(pane);
    if(dusk>.01){
      float adjacent=textureLod(cityRoofs,st-vec2(0.,2.),2.).a;
      area+=elevation.rgb*elevation.rgb*(.65*dusk*adjacent*(1.-pane));
    }
    radiance=pack(unpack(radiance)+light*area);
    // Use continuous coverage in the G-buffer. The same sky, sun,
    // haze, reflected scene and street shadows illuminate near façades.
    lumenBase.rgb=mix(elevation.rgb,lumenBase.rgb,.095)*(.9+.16*streetKey);
    lumenBase.a=mix(.68,.104,pane);
    lumenMeta.r=mix(.086,.89,pane);
    lumenMeta.b*=.88+.12*pane;
  }else if(uv.y< -31.99&&uv.y> -33.01&&uv.x<-.5){
    vec4 top=textureGrad(cityRoofs,st,ds,dt);
    vec4 form=textureGrad(cityRoofs,st+vec2(0.,.75),ds,dt);
    float lightWell=1.-form.b*.376;
    float glass=smoothstep(.65,.99,form.a);
    // Worn roofing, heat plumes and wind exposure vary over the block,
    // even when two frontages specify matching structures and materials.
    float exposure=siteNoise(at*vec2(.00082,.00133));
    float local=siteNoise(at*vec2(.0041,.0073));
    float wind=siteNoise(vec2(dot(at,vec2(.014,.008)),dot(at,vec2(-.0016,.0029))));
    vec3 skin=top.rgb*(.77+.22*exposure+.13*local);
    float loose=smoothstep(.31,.79,.39*exposure+.41*local+.2*wind);
    if(portClimate==1.)skin=mix(skin,vec3(.784,.835,.873),.7*loose*lightWell*(1.-glass));
    else if(portClimate==2.)skin=mix(skin,vec3(.682,.486,.336),.42*loose);
    else skin=mix(skin,vec3(.415,.476,.433),.11*loose);
    lumenBase.rgb=mix(skin,lumenBase.rgb,.15);
    lumenBase.a=mix(mix(.59,.88,loose),.20,form.a);
    lumenMeta.r=mix(.08,.62,form.a);
    lumenMeta.b*=lightWell;
    roofBounce(at,top.a,glass,1.,radiance);
  }
}
#endif


// Each pair encodes decimetres above the lowest surveyed basin. Decoding is
// linear, so hardware filtering of the four bytes preserves metric height.
vec2 cityLevels(vec2 pos,vec4 page,float row) {
  vec2 uv=(pos-page.xy)*page.z+.5;
  if(max(abs(uv.x-.5),abs(uv.y-.5))>.498)return vec2(-512.);
  // A single bilinear survey page. Adjacent rays stop at different
  // buildings, so no implicit screen gradient exists inside the march.
  vec4 h=textureLod(citySurvey,vec2(uv.x,(uv.y+row)/4.),0.);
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
vec2 tallLevels(vec2 pos,vec4 page,float row) {
  vec2 uv=(pos-page.xy)*page.z+.5;
  if(max(abs(uv.x-.5),abs(uv.y-.5))>.498)return vec2(-512.);
  // A single bilinear survey page. Adjacent rays stop at different
  // buildings, so no implicit screen gradient exists inside the march.
  ivec2 size=textureSize(citySurvey,0);
  vec2 q=vec2(uv.x,.25*(uv.y+row))*vec2(size)-.5;
  ivec2 index=ivec2(floor(q));
  vec2 f=fract(q);
  vec4 a=mix(texelFetch(citySurvey,index,0),texelFetch(citySurvey,index+ivec2(1,0),0),f.x);
  vec4 b=mix(texelFetch(citySurvey,index+ivec2(0,1),0),texelFetch(citySurvey,index+ivec2(1),0),f.x);
  vec4 h=mix(a,b,f.y);
  return vec2(dot(h.rg,vec2(6528.,25.5)),dot(h.ba,vec2(6528.,25.5)))-512.;
}
float tallWell(vec2 offset,vec3 p,vec4 page,float row){
  vec2 h=tallLevels(p.xz+offset,page,row);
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
// A height comparison in metres. Shift each tap along the true receiver
// plane, not the micro-normal of the cladding. This keeps shallow light
// under the feet of a chair without printing stair steps on the deck.
vec2 streetLight(vec3 point,vec3 normal) {
  vec3 face=cross(dFdx(point),dFdy(point));
  float pitch=streetCentre.w;
  if(pitch<=0. || dot(normal,streetTowards.xyz)<-.05)return vec2(0.);
  vec3 p=point-streetCentre.xyz;
  float d2=dot(p,p);
  if(d2>46.*46.)return vec2(0.);
  float mixIn=1.-smoothstep(31.*31.,46.*46.,d2);
  vec2 q=vec2(dot(p,streetAcross.xyz),dot(p,streetVertical.xyz));
  vec2 at=(q*streetAcross.w+.5)*vec2(textureSize(cityDepth,0));
  ivec2 centre=ivec2(floor(at));
  vec2 f=fract(at)-.5;
  float here=dot(p,streetTowards.xyz)+streetVertical.w;
  face*=inversesqrt(max(1.e-25,dot(face,face)));
  float cosine=dot(face,streetTowards.xyz);
  vec2 grad=vec2(dot(face,streetAcross.xyz),dot(face,streetVertical.xyz));
  grad*=-sign(cosine)*pitch/max(.16,abs(cosine));
  float epsilon=.012+.009*(1.-abs(cosine))+.026*length(grad);
  float amount=0.,weight=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    ivec2 offset=ivec2(i,j);
    float top=texelFetch(cityDepth,centre+offset,0).r;
    vec2 stepAt=vec2(offset)-f;
    float gap=top-here-dot(grad,stepAt);
    vec2 tent=1.5-abs(stepAt);
    float w=tent.x*tent.y;
    weight+=w;
    amount+=w*smoothstep(epsilon,epsilon+.013,gap);
  }
  return vec2(amount/weight,mixIn);
}
void cityLight(vec3 point,vec3 normal,vec3 look,inout vec3 encoded) {
  vec2 local=streetLight(point,normal);
  float stockAO=lumenMeta.b;
  float localCover=nearbyCover(point,normal);
  lumenMeta.b*=1.-localCover;
  float shadow=local.x*local.y;
  vec4 page=canopyNear;
  float row=0., edge=cityEdge(page,point.xz);
  if(edge>.43){page=canopyMid;row=1.;edge=cityEdge(page,point.xz);}
  if(edge>.43){page=canopyFar;row=2.;edge=cityEdge(page,point.xz);}
  if(edge>.49){lumenMeta.g*=1.-shadow;return;}
  float fade=1.-smoothstep(.39,.49,edge);
  float pitch=page.w;
  vec3 p=point+normal*(pitch*.78+1.45);
  vec2 axis=vec2(.933,.36)*(pitch*1.21+23.);
  vec2 side=vec2(-axis.y,axis.x);
  float well=cityWell(axis,p,page,row)+cityWell(-axis,p,page,row)+
             cityWell(side,p,page,row)+cityWell(-side,p,page,row);
  // A suspended street restricts the sky without blacking out open sides.
  vec2 cap=cityLevels(p.xz,page,row);
  if(row==0.)borrowedLight(point,normal,look,cap,edge,encoded);
  float roof=smoothstep(p.y,p.y+6.,cap.y)*smoothstep(p.y+5.,p.y+12.,cap.x);
  float shade=0.;
  vec3 sun=normalize(citySun.xyz);
  if(sun.y>.008&&dot(sun,normal)>-.05){
    float t=3.5+pitch*1.07;
    for(int i=0;i<12;i++){
      vec3 at=p+sun*t;
      float softness=pitch*.49+t*.036+1.;
      float mask=cityCover(cityLevels(at.xz,page,row),at.y,softness);
      float skyline=1.-local.y*(1.-smoothstep(75.,134.,t));
      shade=max(shade,mask*skyline*(1.-smoothstep(390.,1480.,t)));
      if(shade>.985||t>1370.)break;
      t=t*1.47+pitch*.94+2.1;
    }
  }
  // Other lights remain live. Only the sun and diffuse sky lose energy.
  float weight=fade*mix(1.,.48,smoothstep(10.,80.,pitch));
  float depth=clamp(well*.225+roof*.55,0.,1.);
  lumenMeta.g*=1.-max(shadow,weight*.94*shade);
  lumenMeta.b*=1.-weight*.59*depth;
  float newWell=tallWell(axis,p,page,row)+tallWell(-axis,p,page,row)+
             tallWell(side,p,page,row)+tallWell(-side,p,page,row);
  vec2 high=tallLevels(p.xz,page,row);
  float newRoof=smoothstep(p.y,p.y+6.,high.y)*smoothstep(p.y+5.,p.y+12.,high.x);
  float loss=weight*.59*depth;
  float neoLoss=weight*.59*clamp(newWell*.225+newRoof*.55,0.,1.);
  lumenNormal=vec4(roof,newRoof,loss,neoLoss);
  lumenBase=vec4(stockAO,localCover,well*.25,newWell*.25);
  lumenMeta.rgb=vec3(local.x*local.y,shade,lumenMeta.b);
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
    ${kerbFinish}
  #endif
  vec3 siteNormal=vec3(dot(nCity.xz,cityFrame.xy),nCity.y,dot(nCity.xz,cityFrame.zw));
  vec3 siteView=vec3(dot(viewDirectionW.xz,cityFrame.xy),viewDirectionW.y,dot(viewDirectionW.xz,cityFrame.zw));
  cityLight(siteP,siteNormal,siteView,gl_FragColor.rgb);
  // Both emitter tables are in the same unbent survey as siteP. A
  // rotated city needs the chart-space half-vector for its highlights.
  terminalFlood(siteP,siteNormal,siteView,gl_FragColor.rgb);
  projectionSpill(siteP,siteNormal,siteView,gl_FragColor.rgb);
}
#endif
`
