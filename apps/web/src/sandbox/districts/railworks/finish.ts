// These coatings are incident to actual parts. A warning belongs on a
// crush beam, for example, and cannot continue across the glass or a tyre.
// Distances and wear frequencies are in metres even on a 160 m crane.
export const railFinish = `
 }else if(type==50){
   // Laminated observation cab. Keep one uninterrupted reflection around
   // the chamfer and let the console show through near normal incidence.
   float bow=grain(uv*vec2(1.466,1.044)+variety*125.)-.5;
   vec3 N=normalize(n+T*(.013*bow+.003*mineral)+B*(.029*bow+.011*stream));
   float cv=sat(dot(v,N));
   float fogged=smoothstep(.331,.914,wearMap.b+.317*grit)*.115;
   vec3 sceneColor=reflectionField(reflect(-v,N),.089+fogged,d);
   vec3 ray=cameraLocal/max(d,.001);
   vec3 farSide=local-ray*(1.141/max(.12,cv));
   float dash=rect((farSide.xy-vec2(0.,-1.62)),vec2(.627,.138),aa);
   float panelGlow=band(farSide.x*7.,.102)*dash*(1.-smoothstep(.003,.072,aa));
   vec3 core=mix(vec3(.009,.018,.027),vec3(.045,.079,.094),sat(.42+local.y*.113));
   core+=vec3(.076,.276,.346)*panelGlow;
   float a=sat(.186+.759*fifth(1.-cv)+fogged);
   optics=mix(core,sceneColor,a)*settlement.y;
   optics+=sunlight()*settlement.x*min(3.4,.267*highlight(N,v,sat(dot(N,sun)),cv,.139+fogged));
   glassArea=1.;
 }else if(type==51){
   // Black retroreflective transfer tape, applied only to impact guards.
   float slope=uv.x+(normalModel.z<-.3||normalModel.x>.3?-1.:1.)*uv.y;
   float pitch=.312;
   float k=band(slope/pitch,.228);
   float intact=1.-smoothstep(.742,.981,.72*fineMap.a+.311*wearMap.a);
   base=mix(base,vec3(.071,.079,.084),k*intact);
   base*=.873+.111*wearMap.b+.062*grit;
   rough=.329+.111*k;gloss=.318;
 }else if(type==52||type==53){
   vec2 q=vec2(.5)-panelUV*vec2(1.,8.);
   float legend=ink(type==52?8.+floor(fract(variety*21.74)*4.):5.,q,aa*3.);
   float exposed=smoothstep(.749,.943,.723*fineMap.a+.361*wearMap.a);
   vec3 pigment=type==52?vec3(.949,.931,.852):vec3(.105,.116,.109);
   base=mix(base,pigment,legend*(1.-.516*exposed));
   rough=.394;gloss=.324;
 }else if(type==54){
   // Ribbed anti-slip bars run across the grating. Depth and shadow at
   // the anti-slip tooth recede before the sub-pixel pattern aliases.
   float tooth=(fract(uv.y/.044)-.5)*.044;
   float fade=1.-smoothstep(.002,.018,aa);
   float bar=thin(tooth,.006,aa);
   float tie=band(uv.x/.188,.044);
   float exposed=max(bar,tie);
   base*=mix(.671,.344+.848*exposed,fade);
   relief.y+=.712*sign(tooth)*bar*(1.-tie)*fade;
   rough=.511;gloss=.426;
 }else if(type==55){
   // Helically wound cable. Normal modulation is a lay, not a stack of
   // painted rings. Collapse it into the highlight at a distance.
   float phase=uv.y*143.+uv.x*393.;
   float fade=1.-smoothstep(.00039,.0091,aa);
   base*=.959+.151*cos(phase)*fade;
   relief.x+=.376*sin(phase)*fade;
   rough=.329;gloss=.84;
 }else if(type==56){
   // The aggregate deck has large areas of unmarked mix. Localised wheel
   // wear and paint are applied on the separate physical transfer lanes.
   float chips=smoothstep(.14,.372,grit)*closeDetail;
   base*=1.+.11*(cascade-.5)+.138*(stain-.5)-.251*chips;
   relief*=vec2(2.3,1.84);
   rough=.796;gloss=.037;
 }else if(type==57){
   float r=(fract(uv.x/.161+.5)-.5)*.161;
   float face=1.-smoothstep(.022-aa,.043+aa,abs(r));
   float pitch=1.-smoothstep(.021,.086,aa);
   float flank=thin(abs(r)-.033,.014,aa)*pitch;
   relief.x+=sign(r)*flank*.69;
   base*=mix(.913,.752+.248*face,pitch)+.073*stream;
   rough=.469;gloss=.201;
 }else if(type==58){
   float stone=grain(uv*vec2(.589,.917)+variety*29.);
   float bare=smoothstep(.49,.851,.66*wearMap.a+.31*stone+.167*grit);
   base=mix(base,vec3(.323,.339,.314),bare*.73);
   rough=.621+.119*bare;gloss=.061;
`
