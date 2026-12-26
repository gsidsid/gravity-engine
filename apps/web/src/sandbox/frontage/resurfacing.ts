import { guidanceSpill } from './guides'

// Physical joins and cutouts are mesh edges. This pass works in metres and
// only adds small-scale changes inside a material: no artificial seam grid.
// The lamp and drain stay bright even when the rim has picked up winter salt.
export const resurfacing = String.raw`
#ifdef DIFFUSE
if(vDiffuseUV.y< -23.5 && vDiffuseUV.y> -38.5){
  float process=floor(-vDiffuseUV.y+.5);
  float dusk=1.-smoothstep(.03,.395,portStar.y);
  // The sealed landing surfaces shed runoff. Remove the broad vertical
  // rain streaks of bare siding before applying the finer pooled film.
  color.rgb/=mix(vec3(1.093,1.062,1.017),vec3(.776,.751,.727),stain);
  vec3 axis=abs(localNormal);
  vec2 q=axis.y>.68?siteP.xz:vec2(siteP.x*localNormal.z-siteP.z*localNormal.x,siteP.y);
  float px=max(.0004,length(fwidth(siteP)));
  float detail=1.-smoothstep(.0054,.085,px);
  float fine=1.-smoothstep(.0013,.009,px);
  float wetting=siteNoise(q*.328+vec2(1.71,3.81));
  float bleed=siteBand(q*vec2(1.63,.424)+.46*wetting,px*1.63);
  float salt=siteBand(q*vec2(5.41,4.38)+1.13*bleed,px*5.41);
  float scratches=siteBand(q*vec2(3.82,71.34)+.13*bleed,px*71.34);
  float stipple=siteBand(q*91.71+.481*salt,px*91.71);
  float pits=(siteHash(floor(q*376.44))-.5)*fine;
  float grit=detail*(salt-.5)*.38+(stipple-.5)*.63+.53*pits;
  float scale=.183*bleed+.27*streak+.24*wetting+.24*salt+.136*scratches;
  float soil=smoothstep(.44,.893,scale);
  float shine=pow(clamp(1.-abs(dot(normalW,viewDirectionW)),0.,1.),3.);
  float machining=process>=34.&&process<=36.?.814:process==27.?1.:process==26.?.74:process==25.?1.1:.28;
  float glossy=clamp(machining*(1.13-.93*soil)+.036*scratches,.07,1.);
  float gleam=pow(clamp(dot(R,normalize(vec3(.36,.41,-.86))),0.,1.),56.);
  float film=clamp(.97*glossy+soil*.321+.131*scratches,0.,1.);
  vec3 tint=mix(vec3(.84,.723,.624),vec3(.718,.912,.981),skyWeight);
  vec3 reflected=tint*(.086+.123*gleam+.307*shine)*glossy;
  color.rgb*=1.029+.338*grit-.127*soil+.076*(bleed-.5)+.193*(scratches-.5);
  color.rgb+=reflected*(.387+.65*film)+.023*glossy;
  // The long wearing course gets a different organosilicate sealer
  // than the exposed metal fittings. Damp patches take the sky at
  // glancing angles, while foot traffic buffs the short wavelength.
  vec2 wind=siteWind(q);
  if(process==24.||process==31.||process==33.){
    float breeze=siteNoise(wind*vec2(.042,.094));
    float pools=siteNoise(q*vec2(.142,.036)+.048*wetting+.29*breeze);
    float pond=smoothstep(.596,.881,pools-.157*bleed+.061*salt);
    float dry=mix(1.,.877,pond);
    float scaleError=max(.0,.5-detail)*.1;
    color.rgb*=dry+.073+scaleError;
    color.rgb+=vec3(.087,.119,.136)*(.47+1.73*shine)*pond;
    // A sprayed aggregate over a blasted base. Coarse grit, salt leached
    // into the coating and tread scuffs survive at different distances.
    float silica=siteBand(wind*78.71+.74*salt,px*78.71);
    float quarry=siteBand(wind*vec2(8.66,6.17)+stipple*.38,px*8.66);
    float binder=siteBand(q*vec2(7.56,23.55)+1.19*quarry,px*23.55);
    float flake=smoothstep(.642,.852,.45*silica+.31*binder+.15*stipple+.17*salt);
    float fines=siteBand(wind*vec2(.347,.206)+breeze,px*.347);
    float gnarl=.263*silica+.24*quarry+.27*binder+.227*stipple;
    float buff=clamp(.976-.066*fines-.084*soil+.061*breeze,.83,1.02);
    color.rgb*=buff+.061+.416*(gnarl-.5)+.078*flake+.263*pits;
    color.rgb+=vec3(.042,.032,.024)*flake*(.613+.74*salt);
    #ifdef PORT_FACE
    if(axis.y>.92 && px<.15){
      // Reflect the same local environment as the door frames. The
      // aggregate diffuses the image. Only sealed patches retain strong
      // grazing reflections. Filter out the micro-pits above foot height.
      float reflectedWeight=portFocus.w*(1.-smoothstep(28.,128.,distance(vPositionW,portFocus.xyz)));
      vec3 grainNormal=normalize(vNormalW+vec3(binder-.5,0.,silica-.5)*.031);
      vec3 mirror=reflect(-viewDirectionW,grainNormal);
      float coating=(.23+.54*pond)*(.044+.327*shine);
      vec3 sheen=horizon;
      if(reflectedWeight>.001) {
        vec3 bounced=textureLod(portScene,mirror*vec3(1.,-1.,-1.),4.01-1.63*pond).rgb;
        sheen=mix(horizon,bounced,reflectedWeight);
      }
      color.rgb+=sheen*coating*(1.-smoothstep(.074,.15,px));
    }
    #endif
  }
  if(process==31.||process==33.){
    // Refractory panels retain concentric blowback and longitudinal scuffs.
    // Soft edges follow the spread of the exhaust. Coordinates stay with
    // each actual touchdown axis, even when a whole flightline is moved.
    vec2 local=componentP.xz;
    if(process==33.)local*=.234;
    else local.x-=clamp(round(local.x/38.),-1.,1.)*38.;
    float distanceFromCentre=length(local);
    float range=distanceFromCentre+3.12*(wetting-.5)+1.53*(bleed-.5);
    vec2 wake=local/max(1.,distanceFromCentre);
    float soot=siteBand(11.*wake+local*.348+wetting*.389+(process==33.?0.:floor(componentP.x/38.+.5)*.897),px*(.35+11./max(2.,distanceFromCentre)));
    float plume=1.-smoothstep(.86,13.58,range-4.1*(soot-.5));
    float ash=.441+.254*soot+.239*salt+.29*(bleed-.5);
    float peening=1.-smoothstep(.83,3.9,abs(range-6.1));
    color.rgb*=1.-plume*(.147+.355*ash)+.063*peening;
    color.rgb+=vec3(.037,.024,.016)*plume*(.84+.61*soot);
    // Pairs of brake streaks follow each approach. Feather both sides,
    // break the rubber deposits up and taper them out behind the gear.
    float sway=.163*bleed+.271*siteNoise(q*.192)+.116*(soil-.5);
    float track=abs(abs(local.x)-4.196+sway);
    float heel=(1.-smoothstep(.023,.584,track))*(1.-smoothstep(4.,10.8,abs(local.y-2.)));
    float tread=siteBand(q*vec2(9.4,.614),px*9.4);
    color.rgb*=1.-heel*(.027+.191*tread+.131*salt);

  } else if(process==32.){
    color.rgb+=baseColor.rgb*vec3(.219,.436,.471)*(.91+.14*stipple);
  } else if(process==25.){
    color.rgb+=vec3(.042,.162,.205)*(.75+.39*film+shine);
  } else if(process==28.||process==38.){
    // Granules erode high visibility paint along the prevailing roller
    // direction. Individual chips are filtered before they become subpixel.
    float chips=smoothstep(.498,.769,.13*bleed+.301*stipple+.527*scratches+.24*pits);
    color.rgb=mix(color.rgb,vec3(.164,.18,.18)+.2*color.rgb,.52*chips);
    // A low voltage phosphor under the cut deck identifiers and corner
    // bars carries the clearance instructions through civil twilight.
    // Standard tack paint elsewhere only reflects the approach lamps.
    float outputGain=process==38.?.479:.134;
    color.rgb+=dusk*baseColor.rgb*outputGain*(1.-.641*chips)*vec3(.82,.917,1.);
  } else if(process==29.){
    float brush=siteBand(vec2(q.x*.786,q.y*38.),px*38.);
    color.rgb*=.917+.43*(brush-.5);
  } else if(process==30.){
    color.rgb+=vec3(.019,.054,.082)*film;
  } else if(process>=34.&&process<=36.) {
    // Work in the real housing's coordinates. Offset matches the cove
    // cartridge, with a separate datum for the field's flush prisms.
    bool tie=process==36.;
    vec2 origin=vec2(0.,tie?-3.81:process==35.?-2.29:0.);
    vec2 d=abs(componentP.xz-origin);
    vec2 hole=tie?vec2(.285,.271):vec2(.439,.163);
    vec2 edge=d-(tie?vec2(.387,.382):vec2(.576,.31));
    float washer=length(d-hole);
    float cut=max(max(edge.x,edge.y),.7071*(edge.x+edge.y+(tie?.103:.083)));
    float crevice=1.-smoothstep(.002,.038,abs(cut));
    float joint=1.-smoothstep(.027,.061,washer);
    float sole=smoothstep(.004,.15,-componentP.y);
    float grime=max(.716*joint,.42*crevice+.45*sole);
    float nickel=smoothstep(.345,.653,.47*salt+.31*stipple+.22*scratches+.15*pits);
    float tooth=siteBand(vec2(q.x*206.,q.y*4.),px*206.);
    color.rgb*=1.-grime*(.283+.418*nickel)-.253*sole+.127*tooth;
    color.rgb+=vec3(.132,.074,.036)*nickel*grime;
    color.rgb+=vec3(.127,.138,.146)*nickel*(1.-smoothstep(.004,.023,abs(cut+.029)));
    float polish=1.-smoothstep(.024,.067,abs(sole-.043));
    float fleck=siteBand(q*vec2(64.,23.)+.447*tooth,px*64.);
    vec2 shoulder=tie?vec2(.294,.294):vec2(.378,.166);
    float depth=max(d.x-shoulder.x,d.y-shoulder.y);
    float tarnish=1.-smoothstep(.003,.049,abs(depth)+.029*(fleck-.5));
    float sealant=1.-smoothstep(.004,.031,abs(cut+.014)+.027*(nickel-.5));
    float weathered=.47*tarnish+.31*sealant+.291*grime;
    color.rgb*=1.-weathered*(.619+.518*fleck);
    color.rgb+=vec3(.161,.157,.135)*fleck*nickel*polish;
    color.rgb=mix(color.rgb,vec3(.156,.114,.083),.27*weathered*nickel);
  } else if(process==37.){
    float aggregate=siteBand(q*38.+salt*.49,px*38.);
    float tyres=siteBand(q*vec2(.076,3.78),px*3.78);
    color.rgb*=.991+.472*(aggregate-.5)+.25*(tyres-.5);
  }
  ${guidanceSpill}
}
#endif
`
