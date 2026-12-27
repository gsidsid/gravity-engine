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
    grit=closeRange*((stone-.5)*.215+(fines-.5)*.187-.34*pitting);
    if(grainRange>0.) {
      float chips=siteNoise(at*134.67+fines*.21);
      float grains=siteHash(floor(at*397.))-.5;
      grit+=grainRange*(.318*(chips-.5)+.214*grains);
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
    float rainTrack=wheel*mix(.3,1.,smoothstep(.22,.72,bank*.67+scuff*.33));
    // Thermoplastic line paint picks out high aggregate. Only the binder
    // wears through, leaving the shape of the vector marking undisturbed.
    float chips=marked*closeRange*clamp(1.9*pitting+.12-.23*scuff,0.,1.);
    brightness*=max(.27,1.+mottling*(.91-.44*marked)+grit*(.84+.37*asphalt)-.13*rainTrack-.65*chips);
    surface+=.11*(scuff-.5)+.062*(bank-.5)+.133*chips-.124*rainTrack;
    depression*=1.-.14*closeRange*pitting;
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

