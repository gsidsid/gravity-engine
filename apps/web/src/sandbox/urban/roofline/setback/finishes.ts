// Different wear on a bare roof, a boardwalk, the machine court and the
// honed stone walk. Coordinates are physical along/across the fitted room.
// Stock still owns the substrate, small-scale normal and weather response.
export const terraceWear = String.raw`
#ifdef DIFFUSE
if (stock==74 && vDiffuseUV.y< -49. && vDiffuseUV.y> -53. && vDiffuseUV.x<-.5) {
  float course=floor(-vDiffuseUV.y)-49.;
  vec2 metre=vec2(-1.-vDiffuseUV.x,-49.5-course-vDiffuseUV.y)*256.;
  vec2 texel=max(vec2(.00017),256.*(abs(duv)+abs(duw)));
  float nearField=1.-smoothstep(.29,1.46,pixel);
  float season=lumenPick(p*vec2(.194,.221)+lumenP.y*.036);
  float scour=lumenPick(p*.061+season*.28);
  float wet=smoothstep(.32,.81,.56*season+.44*scour);
  vec2 wear=vec2(0.);
  float relief=skin.height-.47;
  if(course==1.){
    // Thermally treated boards, 154 mm face, staggered ends and dry lips.
    // The seam integrates to its average before it can make a moire.
    float width=.158,grainAA=1.-smoothstep(.017,.102,texel.y);
    float row=floor(metre.y/width);
    float seasonBoard=lumenHash(vec2(row,3.67));
    float run=3.11+1.29*seasonBoard;
    float t=metre.x+3.26*lumenHash(vec2(row,.25));
    float timber=lumenHash(vec2(row,floor(t/run)));
    vec2 d=vec2(run,width);
    vec2 q=fract(vec2(t,metre.y)/d+.5)*d-d*.5;
    vec2 f=abs(q);
    vec2 bevel=1.-smoothstep(vec2(.0016),vec2(.0053,.0041)+texel*.71,f);
    vec2 cover=bevel*min(vec2(1.),vec2(.012,.007)/texel);
    float seam=max(cover.x,cover.y)*grainAA;
    float fatigue=lumenPick(metre*vec2(.688,36.7)+vec2(0.,season*2.76));
    float loam=lumenPick(metre*vec2(.22,3.96));
    float grain=(fatigue-.5)*grainAA;
    float vein=(loam-.5)*(1.-smoothstep(.085,.42,texel.y));
    float tone=.27*(timber-.5)*grainAA+.21*grain+.2*vein;
    albedo*=vec3(1.+tone,1.+tone*.89,1.+tone*.69)*(1.-.5*seam);
    albedo=mix(albedo,vec3(.128,.112,.083),.21*wet);
    rough=clamp(.497+.145*relief+.123*seam-.21*wet+.14*grain,.19,.82);
    ao*=1.-.48*seam;
    wear=.132*sign(q)*cover*grainAA+vec2(0.,.068*grain);
    finishMix=.35;
  } else {
    // Ground mineral aggregate shows in the softer matrix. The slightly
    // porous service court takes wheel scuffs and old oil, the public walk
    // burnishes along the line of travel, leaving small pale inclusions.
    float dust=lumenPick(metre*vec2(.19,1.48)+.58*season);
    float flow=(dust-.52)*nearField;
    float fleck=1.-smoothstep(.015,.095,pixel);
    float stone=lumenPick(metre*18.7+1.9*relief);
    float aggregate=fleck*(smoothstep(.66,.85,stone)-.107);
    if(course==2.){
      float rub=smoothstep(.5,.82,.59*dust+.21*season+.31*scour+.18*relief);
      float draw=lumenPick(metre*vec2(1.11,14.3))-.5;
      float rubber=rub*nearField;
      albedo*=1.-.27*rubber+.119*flow+.25*aggregate;
      rough=clamp(rough-.16*rubber-.19*wet+.05*draw,.19,.89);
      wear=vec2(.041*aggregate,.04*draw*fleck);
    } else if(course==3.){
      float inlay=lumenPick(metre*vec2(.559,5.27)+dust*.59);
      albedo*=1.+.21*aggregate+.174*flow+.127*(inlay-.5)*nearField;
      rough=clamp(rough-.197*wet-.11*(inlay-.45)*nearField-.1*aggregate,.143,.82);
      wear=vec2(.07,-.053)*aggregate;
      finishMix=.67;
    } else {
      float bed=smoothstep(.4,.82,wet*.62+.38*dust+.125*relief);
      albedo*=1.+.137*flow+.16*(scour-.5)+.184*aggregate-.18*bed;
      rough=clamp(rough-.365*bed-.05*aggregate,.233,.962);
      wear=vec2(.043,.032)*aggregate;
    }
  }
  // The grain follows the owner's orientation through the turn of a wing.
  vec3 across,along;
  lumenFrame(dpx,dpy,-256.*duv,-256.*duw,across,along);
  bump+=across*wear.x+along*wear.y;
  albedo*=1.-.087*wet;
}
#endif
`
