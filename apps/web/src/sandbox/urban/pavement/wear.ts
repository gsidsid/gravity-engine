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
  surface=clamp(surface,.12,.97);
}
`

