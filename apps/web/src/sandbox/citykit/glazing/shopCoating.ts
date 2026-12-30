// A fixed laminated window looks out from a deep, dim room. At
// grazing angles the bright street dominates even a dark pane. Keep
// the surveyed opposite facade as the source for the two outer plies.
export const shopCoating = String.raw`
  if(family>=5.5){
    bool dining=family<6.5;
    float exposure=1.-night;
    float glancing=1.-smoothstep(.18,.88,nv);
    float outer=1.-smoothstep(.016,.091,px);
    float colourGain=mix(1.61,1.97,exposure);
    float gain=colourGain*(dining?.93:1.03);
    // Oxide deposition on the outboard leaf. Preserve lamp colour
    // on the inboard reflection and let the two approach unity at
    // grazing incidence. Use transmittance for absorption, not a
    // constant white layer over the view into the room.
    r+=outer*(1.-r)*(.029+.056*glancing);
    g*=1.+outer*(ice?.63:.31);
    env*=mix(vec3(1.),vec3(.905,1.013,1.061)*gain,outer);
    #ifdef STREET_OUTLOOK
    if(cover>.001&&streetBase.w>1.){
      // Thin secondary image at the lower edge of a lit bay. The
      // separation follows the reflected eye ray through a 24 mm gap.
      float gap=.048*ray.x*inversesqrt(max(.1,2.28-ray.x*ray.x));
      float shift=gap*(1.+.07*min(t,48.));
      float module=max(1.,2.*span/max(1.,floor(2.*span/3.87+.5)));
      float u=abs(fract((hit.x+span-shift)/module)-.5);
      float transom=line(level-2.68,.117,blur.y);
      float entry=1.-smoothstep(.26,.42,u+.37*blur.x/module);
      vec3 ballast=ice?vec3(1.,.685,.366):dry?vec3(.73,.926,.996):vec3(1.,.748,.493);
      env+=outer*cover*(.27+.62*night)*entry*transom*ballast;
    }
    #endif
    if(outer>.0){
      // The edge cladding casts a cold bridge in the inner ply. The
      // heater clears the middle first. Water collects along narrow
      // rivulets and the bottom shoe, grit in dry climates.
      float band=1.-smoothstep(.029,.32,edge+.034*streak+.017*grain);
      float steam=dining&&ice?.232:dry?.044:ice?.107:.068;
      float collect=clamp(.61*band+.58*weep+.191*margin,0.,1.);
      float rivulet=grit(vec2(floor(27.*q.x+31.*f),floor(f*11.)));
      float trail=1.-smoothstep(.12,.69,bed-.113*rivulet+.03*grain);
      float falloff=smoothstep(.703,.99,rivulet)*trail;
      float meniscus=1.-smoothstep(.003,.014+stepUV.x,
        abs(fract(q.x*27.+31.*f)-.524)/27.);
      float trace=falloff*meniscus;
      dew+=outer*steam*(collect*(.81+.27*streak+.19*grain)+.433*trace);
      haze+=dew+.047*trace*detail;
      // Discontinuous ceramic safety print follows the two edge
      // spacers. A dotted sink mark at eye height is confined to one
      // corner of each broad leaf. A clear sightline to the kitchen
      // matters more than a continuous crossbar.
      float a=abs(fract((bed-.037)/.025)-.5)*.025;
      float dots=line(dl.x-.044,.0033,stepUV.x)*line(a,.0039,stepUV.y);
      float bandY=(dining?1.067:1.286)-bed;
      vec2 spot=vec2((fract((q.x+.016)/.051)-.5)*.051,bandY);
      float print=1.-smoothstep(.004,.008+px,length(spot));
      print*=smoothstep(.063,.143,dl.x)*(1.-smoothstep(.47,.712,dl.x));
      float glance=1.-smoothstep(.004,.025,px);
      frit+=glance*(.412*dots+.73*print);
      env+=vec3(.41,.447,.435)*print*glance*(.217+.783*exposure);
      // Mineral lip above the gasket and two strands of resistance
      // wire warm the foot of Frost's large dining windows.
      if(ice){
        float heater=line(abs(bed-.12)-.012,.0017,stepUV.y);
        float terminal=line(dl.x-.084,.009,stepUV.x)*line(bed-.12,.023,stepUV.y);
        frit+=.51*heater+.7*terminal;
        env+=vec3(.183,.11,.053)*heater;
      }
    }
  }
`
