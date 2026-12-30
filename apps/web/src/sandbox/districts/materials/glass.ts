import { interiorGLSL } from '../../citykit/glazing/interior.ts'

export const glass = `
${interiorGLSL}
// One aperture. Coordinate p is relative to the centre of the visible
// pane. The near projection and the distant coating share a 3.2 by 3.6 m
// pitch, rather than fitting a random number of windows into each wall.
vec3 pressureGlass(vec2 p,vec2 ext,vec3 v,vec3 n,vec4 grainMap,vec4 rust,float seed,
                   float d,float aa,float sunAccess,float cover,bool lobby,bool built,bool publicEntry,bool transfer){
  vec3 horizontal=normalize(cross(n,vec3(0.,1.,0.)));
  vec3 upright=cross(horizontal,n);
  mat3 toWorld=mat3(horizontal,upright,n);
  // The furnishings hand off according to their projected size. A
  // zoomed facade keeps its rooms even when the camera is far away.
  float near=1.-smoothstep(.029,.092,aa);
  vec2 gap=ext-abs(p);
  float rim=min(min(gap.x,gap.y),abs(p.x)-.036);
  float contact=max(0.,min(gap.x,gap.y));
  float dirt=smoothstep(.54,.951,rust.b+.36*(grainMap.a-.5));
  float humidity=.31+.68*season.x;
  // The seal insulates less well than the centre, and snow collects
  // along the bottom gasket. Salt, dust and minute runnels share exposure.
  float radius=.004+.068*humidity*rust.a+.031*season.y*dirt;
  radius+=.14*season.x*smoothstep(.52,.87,rust.a+.23*dirt)*step(p.y,-.36);
  float rime=(1.-smoothstep(radius*.38,radius+.017+aa,contact))*near*(.761+.423*grainMap.a);
  float dirtMask=sat(.106*dirt+.039*rust.a+.18*season.y*dirt+.79*rime)*near;
  vec2 warp=.002*(grainMap.xy-.5)+.0024*(rust.xy-.5);
  // The two laminate leaves bow independently between the stiles.
  warp+=vec2(sign(p.x)*.65-p.x,-p.y)*(.0019+.0067*seed);
  warp+=.021*sign(p)*(1.-smoothstep(.002,.041,contact))*near;
  vec3 norm=normalize(n+toWorld*vec3(warp,0.));
  float nv=sat(dot(v,norm)),rough=.094+.032*seed+.31*dirtMask;
  vec3 R=reflect(-v,norm);
  vec3 outgoing=R*toWorld;
  vec3 L=sun*toWorld;
  float lit=dot(sun,norm);
  vec2 slope=-(v*toWorld).xy/max(.03,nv);
  float visibility=1.,ambient=.91;
  vec3 gallery=vec3(.031,.042,.052);
  if(!lobby){
    // Reflection in the forward leaf sees the splayed reveals, not the
    // sky, when it exits through the projecting soffit, sill or either jamb.
    vec2 toOuter=outgoing.xy/max(.04,outgoing.z);
    vec2 throat=p+toOuter*vec2(.417,.548);
    vec2 wall=vec2(1.325,1.223);
    float edge=.026+.042*rough+.68*aa;
    visibility=rect(throat,wall,edge);
    vec2 leaving=p+L.xy/max(.03,L.z)*vec2(.417,.548);
    sunAccess*=rect(leaving,wall,edge);
    float mullion=thin(p.x+toOuter.x*.095,.038,edge*.46);
    visibility*=1.-.84*mullion;
    float sill=1.-smoothstep(-1.314,-1.161,throat.y);
    gallery+=vec3(.068,.074,.078)*sill;
    ambient*=.51+.48*smoothstep(.019,.363,rim);
    if(built){
      // Actual light bar and transom reflected by the outer surface.
      vec2 lamp=p+toOuter*.296;
      float fixture=thin(lamp.y-1.128,.016,edge*.62)*thin(lamp.x,.884,edge);
      gallery+=vec3(1.,.566,.227)*(.29*exp(-8.*abs(lamp.y-1.128))+1.67*fixture);
      visibility*=1.-fixture;
    }
  }
  float distant=smoothstep(.39,1.53,aa);
  visibility=mix(visibility,.756,distant);
  ambient=mix(ambient,.735,distant);
  float day=smoothstep(-.072,.24,sun.y);
  float occupied=randomAt(vec2(floor(seed*703.),11.49));
  float work=lobby?1.:smoothstep(.532,.694,occupied+.217*(1.-day));
  float resolved=1.-smoothstep(.47,1.29,aa);
  work=mix(.359+.221*(1.-day),work,resolved);
  float layoutId=roomUse(seed);
  float use=lobby?1.:mix(.491,step(.51,layoutId),resolved);
  if(publicEntry)use=transfer?1.:0.;
  vec3 palette=mix(vec3(1.,.563,.263),vec3(.619,.855,1.),use);
  vec3 transmitted=vec3(0.);
  if(near<1.){
    // Anchor the projection at the physical floor used by suite().
    vec2 offset=lobby?vec2(1.83,1.37):vec2(1.537,1.61);
    vec3 extent=lobby?vec3(3.66,2.81,5.81):vec3(3.074,3.02,mix(3.94,5.16,seed));
    if(publicEntry){offset=ext;extent=vec3(ext*2.,6.4);}
    // Preserve suite's handedness and its service counter or lounge.
    float flip=!lobby&&fract(layoutId*2.)>.5?-1.:1.;
    vec2 handed=vec2(flip,1.);
    vec3 key_=vec3(seed,occupied,lobby?.53:layoutId<.51?.66:.34);
    vec3 source=palette*((.274-.059*day)*work);
    transmitted=bayView(p*handed+offset,extent,vec3(slope*handed,1.),vec2(aa*1.79),
                        vec3(.31,.41,.52)*day,source,key_);
  }
  if(near>.001){
    vec3 room;
    if(publicEntry)room=entranceHall(vec3(local.x,profile.x,local.z),slope,aa,transfer);
    else room=suite(p,slope,L,seed,work,aa,sunAccess,lobby);
    if(!lobby){
      // Blinds hang 13 cm behind the pane. The slats and cords project
      // onto their own plane and move across the walls as the eye travels.
      vec2 slats=p+.13*slope;
      float lowered=1.19-1.97*smoothstep(.41,.781,fract(seed*4.81));
      float shutter=step(.18,seed)*smoothstep(lowered-aa,lowered+aa,slats.y);
      float pitch=seam(slats.y,.049,.018,aa);
      float cord=thin(abs(slats.x)-.967,.008,aa);
      float lip=thin(slats.y-lowered,.021,aa)*step(.18,seed);
      vec3 blind=vec3(.132,.141,.14)*(.369+.41*work+.207*day);
      blind*=.77+.46*seam(slats.y+.012,.049,.009,aa)-.44*cord;
      room=mix(room,blind,sat(shutter*max(pitch,cord)+lip*.84));
    }
    transmitted=mix(transmitted,room,near);
  }
  float fresnel=(publicEntry?.098:.161)+.827*fifth(1.-nv);
#ifdef DISTRICT_SURFACE_PASS
  // Scene reflections and direct sun are applied later in this pass.
  // Send only light that actually came through the glass to the lamp
  // buffer, so reflected skies do not brighten like lamps at dusk.
  return vec3(.001,.0,.12+dot(transmitted,vec3(.333)))*(ambient*(1.-fresnel)*(1.-.78*dirtMask));
#else
  vec3 outside=reflectionField(R,rough,d);
  vec3 reflected=mix(gallery,outside,visibility)*(.68+.32*cover);
  if(publicEntry){
    // At shallow angles the outside leaf sees the canopy ceiling, with
    // three warm downlights. At eye level it sees the actual streetscape.
    float rise=(4.108-profile.x)/max(.016,outgoing.y);
    vec2 lamp=local.xz+rise*vec2(outgoing.x,-outgoing.z);
    float inside=smoothstep(-3.981,-3.783,lamp.y)*step(.016,outgoing.y)*thin(lamp.x,7.091,.263);
    float strip=thin(lamp.y+1.231,.053,.038+aa);
    float span=min(abs(lamp.x),abs(abs(lamp.x)-4.53));
    float fixture=thin(span,1.457,.031+aa);
    vec3 under=vec3(.029,.038,.043)+vec3(1.,.61,.357)*strip*fixture*1.91;
    reflected=mix(reflected,under,inside);
  }
  float solar=highlight(norm,v,sat(lit),nv,rough);
  reflected+=sunlight()*min(9.,solar*.68)*sunAccess*visibility;
  vec3 result=mix(transmitted*ambient,reflected,fresnel);
  vec3 sediment=mix(vec3(.248,.181,.114),vec3(.478,.593,.645),season.x);
  result=mix(result,sediment*(.4+.42*sat(lit)*sunAccess),dirtMask*.78);
  if(built){
    // The laminate certification is etched, not a separate luminous decal.
    float rating=ink(7.,(p-vec2(.997,-1.023))/vec2(.308,.127),aa*6.);
    result=mix(result,vec3(.54,.63,.64),rating*.36*near);
  }
  if(lobby&&(!publicEntry||abs(local.x)<1.961)){
    // Deposits on the inner edge of a push pad. Cleaning follows the
    // panic bar, while worn hand areas have a different specular haze.
    vec2 hand=vec2(abs(p.x)-.234,p.y+.331);
    float smear=rect(hand,vec2(.197,.273),.089);
    float swab=thin(hand.y+.091,.193,aa+.074)*thin(p.x,1.21,aa+.094);
    float oil=smoothstep(.49,.91,.47*rust.b+.61*grainMap.a);
    float stain=sat((.089*smear+.044*swab)*oil)*near;
    result=mix(result,sediment*(.51+.17*day),stain);
    float safety=thin(abs(p.y-.125)-.02,.006,aa)+thin(p.y-.125,.008,aa);
    safety+=thin(p.y-.19,.024,aa)*seam(p.x,.114,.032,aa);
    if(!publicEntry)result=mix(result,vec3(.33,.396,.42),sat(safety)*.51);
  }
  return result;
#endif
}
`
