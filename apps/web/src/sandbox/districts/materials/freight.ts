// Factory materials use physical pitches. Raised seams affect the normal
// inside the fold only. A distant shutter has the mean colour of its blades.
export const freightFinish = `
 }else if(type==30&&abs(n.y)<.64){
   // Laminated safety glass in continuous strip lights. No square punched
   // window treatment here. The reflection stays coherent over the curve.
   float arc=dot(local,normalize(cross(normalModel,vec3(0.,1.,0.))));
   float seamX=(fract(arc/2.81+.5)-.5)*2.81;
   float cap=1.-smoothstep(.032-aa,.036+aa,abs(seamX));
   float bead=1.-smoothstep(.061-aa,.064+aa,abs(seamX));
   float streak=grain(vec2(arc*.291,profile.x*.071)+variety*19.);
   float vision=1.-mix(bead,.046,smoothstep(.117,1.11,aa));
   float mask=1.-smoothstep(.012,.41,abs(seamX)+aa*.19);
   vec3 bent=normalize(n+T*((streak-.5)*.029-.003*seamX)+B*(.014*grit));
   vec3 ray=reflect(-v,bent);
   vec3 glint=reflectionField(ray,.118+.083*mineral,d);
   float edgeLight=sat(dot(v,bent));
   float transmission=(.118+.808*fifth(1.-edgeLight))*(1.-.458*mask);
   vec3 behind=vec3(.026,.043,.047)*(1.-.51*mask)*(1.+.471*streak);
   // Distant perspective through the blue slab to the second bank of
   // fluorescent strips on the back wall. Behind the seals, never printed
   // on the outside of a mullion.
   vec2 room=vec2(arc,profile.x)-vec2(dot(v,normalize(cross(n,vec3(0.,1.,0.)))),v.y)*4.62/max(.18,edgeLight);
   float fixture=band(room.y*.318,.013)*(1.-band(room.x*.182,.198));
   float lights=.31+.51*(1.-smoothstep(-.17,.31,sun.y));
   behind+=(vec3(.721,.838,1.)*fixture*lights+.003)*(1.-mask);
   float NL=sat(dot(bent,sun));
   optics=mix(behind,glint,transmission)*settlement.y;
   optics+=sunlight()*settlement.x*min(3.5,.23*highlight(bent,v,NL,edgeLight,.172));
   glassArea=vision;
   base=mix(vec3(.046,.061,.076),vec3(.358,.384,.396),cap);
   rough=.36;gloss=.391;
 }else if(type==31||type==32||type==33){
   bool shutter=type==31;
   bool fins=type==33;
   bool vertical=!fins&&!shutter;
   float axis=vertical?uv.x:uv.y;
   float pitch=fins?.159:shutter?.289:1.137;
   float phase=(fract(axis/pitch+.5)-.5)*pitch;
   float lip=fins?.043:shutter?.021:.024;
   float resolve=1.-smoothstep(.029,pitch*.85+.034,aa);
   float nearFold=1.-smoothstep(lip-aa,lip+aa,abs(phase));
   float bent=sign(phase)*smoothstep(-aa,lip*.39+aa,abs(phase))*nearFold*resolve;
   float crease=1.-smoothstep(.006-aa,.007+aa,abs(phase));
   relief+=(vertical?vec2(1.,0.):vec2(0.,1.))*bent*(vertical?.791:-.676);
   float runoff=grain(vec2(uv.x*1.247,uv.y*.139)+26.*variety+deviation*.58);
   float soil=1.-smoothstep(.141,1.14+1.37*stain,profile.x-.42);
   float wash=(.57*runoff+.32*wearMap.b+.25*stain);
   float chalk=smoothstep(.61,.811,wash+.131*grit);
   if(fins){
     float vOpen=1.-smoothstep(-.036-aa,.039+aa,phase);
     base*=mix(.77,.191+vOpen*.638+nearFold*.68,resolve);
     rough=.481;gloss=.374;
   }else{
     base*=1.+.171*(wash-.541)-.219*soil-.148*chalk;
     base*=1.-resolve*(crease*.38+(vertical?-.13:.11)*nearFold);
     rough=(shutter?.413:.357)+soil*.18+.172*chalk;
     gloss=shutter?.187:.278;
   }
   if(shutter&&abs(n.y)<.64){
     float land=profile.x/profile.y;
     float fade=smoothstep(.062,.287,land);
     float canopy=1.-smoothstep(.404,.442,land);
     base*=.629+.371*fade;
     occlusion*=.54+.46*canopy;
     float ru=abs(local.x)/max(grade.z,.01);
     float bay=fract(ru*2.425);
     float cone=.13+.31*(1.-smoothstep(.091,.414,abs(bay-.5)));
     glow+=vec3(1.,.561,.272)*cone*exp(-max(0.,.406-land)*22.)*smoothstep(.167,.392,land);
   }
`
