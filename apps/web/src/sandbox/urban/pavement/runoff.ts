// The wet surface is clipped to the public paving at the elevation of
// its own terrace. The overhang supplies a drip line while its solid
// footprint still shields the shop. All lengths are in metres.
export const apronWater = String.raw`
void apronWater(vec2 site,vec4 walk,float height,float lip,float dist,float px,
                float wet,inout float access,out vec3 seams){
  seams=vec3(0.);
  if(walk.z<6.4||walk.x<5.22||walk.y<6.199||walk.y>walk.z+1.||
     abs(height)>.087||dist>77.||wet<.12||access<.001)return;
  float live=smoothstep(.12,.67,wet)*(1.-smoothstep(43.,77.,dist))
            *(1.-smoothstep(.028,.087,abs(height)))*smoothstep(6.199,6.46,walk.y);
  if(live<=0.)return;
  float near=1.-smoothstep(.015,.086,px);
  float slot=walk.y-mix(6.199,walk.z,.57);
  // A depression on the uphill side of the actual 57 mm expansion
  // drain. The flow is faster above the channel and collects in fans
  // downstream of low spots in the iron. The opening itself stays dry.
  float fallLine=value(vec2(walk.x*.722,slot*.091)+site*.047);
  float pad=value(site*.93+walk.xy*.39);
  float tooth=near*(value(site*16.3)-.5);
  float fracture=.083*(pad-.5)+.047*tooth;
  float mouth=smoothstep(.021,.069+px,abs(slot));
  float catchment=1.-smoothstep(.043,.172+pad*.29,abs(slot-.025+fracture));
  float fan=smoothstep(.47,.82,fallLine+.16*tooth)
            *(1.-smoothstep(.16,.72+pad*.464,abs(slot+.19+fracture)));
  float flow=(.58*catchment+.71*fan)*mouth;
  // The awning intercepts nearly all rain. A thin row of falling
  // drops at the outer lip makes dark spots surrounded by a less wet
  // band. Keep the surveyed dry side completely dry.
  if(lip>-.16&&lip<1.65){
    float rivet=value(vec2(walk.x*2.15,walk.y*.37)+site*.24);
    float drip=.067+.166*rivet+.067*fracture;
    float hit=1.-smoothstep(.018,.111+px*1.4,abs(lip-drip+fracture));
    float spatter=smoothstep(.31,.68,rivet+.52*tooth)*hit;
    float recess=(1.-smoothstep(.0,.27+.88*pad+.15*tooth,lip))
                *(.59+.28*fallLine-.15*tooth);
    access*=1.-live*clamp(recess-.73*spatter,0.,.994);
    flow+=.6*spatter;
  }
  // Below the film, abrasion follows the uneven edges of the drain.
  seams=vec3(clamp(flow,0.,1.)*live,(1.-mouth)*live,
             (pad-.5+.36*tooth)*live);
}
`
