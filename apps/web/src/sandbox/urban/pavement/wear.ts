// Stock numbers 76–79 describe the *cut geometry* in the road survey.
// Measurements are in metres in the local pavement frame. Scuffs and
// aggregate should never grow with a wider street or a longer bridge.
// Both lighting paths call this block after establishing the base finish.
export const streetWear = String.raw`
{
  float asphalt=float(coat==76);
  float marked=float(coat==77);
  float closeRange=1.-smoothstep(.024,.158,span);
  float grainRange=1.-smoothstep(.003,.026,span);
  // Mix a district-wide film with the local ground. Do not tie a patch of
  // salt or dust to the start of a repeated road segment.
  float bank=siteNoise(siteP.xz*vec2(.132,.071));
  float scuff=siteNoise(siteP.xz*vec2(.327,.48)+bank*.62);
  float mottling=(bank-.5)*.163+(scuff-.5)*.224;
  float pitting=0.;
  float grit=0.;
  if(closeRange>0.){
    float fines=siteNoise(at*26.1+scuff*.46);
    float stone=siteNoise(at*6.31+1.3*fines);
    pitting=1.-smoothstep(.16,.34,fines*.72+stone*.28);
    grit=closeRange*((stone-.5)*.177+(fines-.5)*.143-.26*pitting);
    if(grainRange>0.) {
      float chips=siteNoise(at*134.67+fines*.21);
      float grains=siteHash(floor(at*397.))-.5;
      grit+=grainRange*(.239*(chips-.5)+.153*grains);
    }
  }
  if(coat==79){
    // Nonslip brass studs and drained channel covers have different
    // installed roughness. Preserve the height of the walking plane.
    bool grate=coating<.49;
    vec2 pitch=grate?vec2(.107,.036):vec2(.056);
    vec2 cell=(fract(at/pitch+.5)-.5)*pitch;
    vec2 d=abs(cell);
    float weight=1.-smoothstep(.005,.038,span);
    float w=max(.0006,span*.7);
    float radial=length(cell);
    float recess=grate ? 1.-smoothstep(-w,w,max(d.x-.041,d.y-.0075))
                       : 1.-smoothstep(.011-w,.014+w,radial);
    if(grate){
      float cut=mix(.32,recess,weight);
      brightness*=1.-.73*cut;
      surface+=.28*cut;
      depression*=1.-.49*cut;
      slope-=weight*vec2(0.,.32*sign(cell.y))*(1.-smoothstep(.0004,.003+w,abs(d.y-.0075)));
    }else{
      float shoulder=1.-smoothstep(.001,.004+w,abs(radial-.011));
      brightness*=1.+weight*(.117*recess-.18*shoulder);
      surface-=.17*weight*recess;
      slope+=.36*weight*shoulder*cell/max(.001,radial);
    }
  }else{
    float wheel=float(coat==76 && coating<.71);
    // The contact bands are a record of pressure. Only the part
    // covered by unbroken binder returns a wet, grazing highlight.
    // The stock number distinguishes that pour from rough aggregate.
    float glaze=smoothstep(.43,.76,.43*bank+.57*scuff-.11*pitting);
    float rainTrack=wheel*glaze;
    surface+=wheel*(.199-.036*glaze);
    brightness*=1.+wheel*(.053-.082*glaze);
    // Thermoplastic line paint picks out high aggregate. Only the binder
    // wears through, leaving the shape of the vector marking undisturbed.
    float chips=marked*closeRange*clamp(1.9*pitting+.12-.23*scuff,0.,1.);
    brightness*=max(.27,1.+mottling*(.91-.44*marked)+grit*(.84+.37*asphalt)-.13*rainTrack-.65*chips);
    surface+=.11*(scuff-.5)+.062*(bank-.5)+.133*chips-.058*rainTrack;
    depression*=1.-.14*closeRange*pitting;
  }
  // Deicing leaves a chalky bloom at the edge of wet patches. Worn
  // running bands polish faster and stay dark in the hollows. Use the
  // city parcel frame here so the two sides of a span share the stain.
  if(coat==76||coat==77){
    float roll=1.-smoothstep(.32,2.41,span);
    vec2 world=siteP.xz;
    float bed=siteNoise(world*.0371+vec2(17.4,5.2));
    float polish=float(coat==76&&coating<.71);
    float pavement=asphalt*(1.-.13*polish);
    float fogOil=smoothstep(.625,.91,.48*bank+.34*bed+.18*scuff);
    float bleed=smoothstep(.48,.59,bank*.58+bed*.42+.067*scuff);
    float salts=4.*bleed*(1.-bleed);
    brightness*=1.+pavement*((bed-.5)*.33+salts*.091)-fogOil*.21;
    surface-=fogOil*.121+polish*(.019+.017*bleed);
    // Long sealed scars are discontinuous. Resolve the ragged edges of
    // each strip at ground level and integrate to the filter footprint.
    if(roll>.01){
      vec2 q=world*vec2(.169,.113)+vec2(7.41,-3.72);
      float block=siteNoise(q);
      float risk=smoothstep(.445,.701,bed*.42+scuff*.33+bank*.25);
      float abrasion=smoothstep(.57,.82,scuff*.44+block*.41+.21*bank+.093*pitting);
      float crack=0.,shoulder=0.;
      if(span<.63&&risk>.004){
        float jag=siteNoise(world*1.216);
        float worm=siteNoise(world*4.73+vec2(14.7,37.3));
        float vein=(block-.5)*9.1+.424*(jag-.5)+.114*(worm-.5);
        float width=max(.011,span*.94);
        float seam=.013+.059*jag*jag;
        float k=clamp(.09/width,0.,1.)*risk*(1.-smoothstep(.16,.63,span));
        crack=k*(1.-smoothstep(seam-width,seam+width,abs(vein)));
        shoulder=k*(1.-smoothstep(.004,.034+width,abs(abs(vein)-seam)));
        slope+=pavement*vec2(.074,-.084)*sign(vein)*shoulder;
      }
      // Keep the binder visible through chips in painted thermoplastic.
      // Oil on top of paint stays glossier than the surrounding grit.
      float bare=clamp(abrasion*.64+.27*closeRange*pitting+.38*crack,0.,.83);
      brightness*=max(.22,1.+roll*(asphalt*(.19*(block-.5)-.57*crack+.113*shoulder-.157*abrasion)-marked*bare));
      surface+=roll*(marked*.19*bare-asphalt*(.165*crack+.086*abrasion));
      depression*=1.-roll*(.19*crack+.068*abrasion);
    }
  }
  // Jointed precast paving in the city. Phase the returns with the block,
  // even on a rotated terrace. Integrate the small grooves over the pixel
  // before the outdoor fog and snow passes. Neither the sun nor the camera
  // should cause a bright moving line at the far end of a row.
  if(coat==78 && coating>.74 && span<.54){
    bool polar=coating>.785;
    bool works=!polar && coating>.768;
    vec2 pitch=polar?vec2(1.44,3.24):works?vec2(3.84,2.16):vec2(2.16,1.08);
    vec2 lane=at/pitch+vec2(.186,.355);
    if(!polar)lane.x+=.5*mod(floor(lane.y),works?3.:2.);
    vec2 part=floor(lane);
    vec2 st=(fract(lane)-.5)*pitch;
    vec2 joint=pitch*.5-abs(st);
    float width=max(.001,span*.64);
    float keep=1.-smoothstep(.126,.54,span);
    float grain=siteHash(part+vec2(82.7,3.15));
    float weather=siteHash(part.yx+vec2(41.23,.63));
    float cut=polar?.015:works?.010:.008;
    cut+=.007*max(0.,scuff-.33)+.013*pitting;
    vec2 bite=1.-smoothstep(vec2(cut-width),vec2(cut+width),joint);
    vec2 arris=1.-smoothstep(vec2(cut),vec2(cut+.019+width),joint);
    float fade=keep*min(1.,.033/width);
    float groove=max(bite.x,bite.y);
    float land=min(joint.x,joint.y);
    float dirt=(1.-smoothstep(.011,.213,land))*(.19+.16*scuff)*keep;
    float damp=1.-smoothstep(.06,.35,land+.16*(.5-bank));
    brightness*=1.+keep*(.173*(grain-.5)+.098*(weather-.5))-.52*groove*fade-dirt;
    slope+=sign(st)*(.28*fade)*(arris-bite);
    depression*=1.-.49*fade*groove;
    surface+=.071*keep*(grain-.5)-.08*damp*keep;
    if(closeRange>.01){
      // Anchor pockets behind the corner chamfers, plus a shallow saw
      // relief on the long sides of removable surface heating trays.
      vec2 bolt=joint-(works?.107:.078);
      float radius=length(bolt);
      float hole=polar?.024:.017;
      float inset=1.-smoothstep(hole-width,hole+width,radius);
      float lip=1.-smoothstep(.001,.005+width,abs(radius-hole-.005));
      float fit=closeRange*min(1.,.02/width)*float(polar||works||grain<.35);
      brightness*=1.+fit*(.18*lip-.48*inset);
      surface-=.34*inset*fit;
      slope+=.18*fit*sign(st)*bolt*lip/max(.001,radius);
      if(polar){
        float seal=1.-smoothstep(.005,.009+width,abs(joint.x-.151));
        brightness*=1.-.38*fit*seal;
      }
    }
  }
  surface=clamp(surface,.12,.97);
}
`
