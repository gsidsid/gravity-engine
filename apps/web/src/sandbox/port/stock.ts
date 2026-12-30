import { botanicalStandard } from '../citykit/arboretum/finish.ts'
import { streetWear } from '../urban/pavement/wear'

// This fragment only runs on explicitly finished fittings. The coating
// comes from the shop profile, not a colour threshold or a grid projected
// onto the building. Profile normals include folded edges and turned bores.
export const finishedStock = String.raw`
#if defined(PORT_FACE) && defined(DIFFUSE)
  {
    float stock=floor(fitted.z+.5);
    if(stock>=64.){
      float exposureFilm=portDust.w*mix(1.,.084,heated);
      float pixel=max(.0003,max(length(dFdx(siteP)),length(dFdy(siteP))));
      float macro=1.-smoothstep(.002,.013,pixel);
      float fine=1.-smoothstep(.034,.201,pixel);
      vec3 n0=normalize(vNormalW);
      vec3 n=normalize(mix(n0,normalW,.287));
      vec3 r=reflect(-viewDirectionW,n);
      float ndv=clamp(dot(n,viewDirectionW),0.,1.);
      float edge=pow(1.-ndv,4.25);
      float direct=clamp(dot(diffuseBase,vec3(.237,.613,.15)),0.,1.);
      vec3 axis=abs(siteN);
      vec2 p=axis.z>max(axis.x,axis.y)?siteP.xy:axis.x>axis.y?siteP.zy:siteP.xz;
      float grain=siteNoise(p*vec2(57.3,3.25));
      float dustFilm=siteNoise(p*vec2(11.34,1.86)+grain*.117);
      float pits=siteNoise(p*vec2(82.,69.));
      float speck=siteHash(floor(p*636.))-.5;
      float salt=smoothstep(.64,.829,dustFilm*.59+grain*.176+pits*.236);
      float rain=siteNoise(p*vec2(146.,4.38)+.314*dustFilm)-.5;
      vec3 edgeTrace=vec3(0.);
      #ifdef SURVEYED_PARTS
        edgeTrace=relief(componentP,pixel);
      #endif
      // Read ahead of the branch, which has no screen derivatives of its own.
      // Other stock points outside the sheet, where the reader stops at once.
      float graphic=max(0.,stock-80.);
      vec2 local=(vDiffuseUV*vec2(4.,8.)-.12)/.76;
      vec2 address=vec2(mod(graphic,2.),floor(graphic*.5)) + local*vec2(.987,.958)+vec2(.0065,.021);
      if(stock<80.)address=vec2(-4.);
      vec4 plate=legendPaint(address*vec2(512.,128.),address/vec2(2.,8.));
      if(stock>=80.){
        vec3 ink=pow(plate.rgb/max(plate.a,.01),vec3(1./2.2));
        float light=fitted.w;
        float damage=macro*smoothstep(.29,.51,speck)*salt;
        color.rgb=ink*(light+max(.24,direct*.688)+.46*color.rgb);
        color.rgb*=1.-.332*damage-.053*grain;
        color.rgb+=skyWeight*vec3(.072,.087,.091)*edge;
      }else{
        float machined=float(stock==65.||stock==66.);
        float rubber=float(stock==67.||stock==73.);
        // The forward reflection samples the substrate before city wear.
        // A hot motorway has a continuous binder under the pressed track.
        // Pick the same cube-map level on either side of a roller seam.
        bool expressBinder=stock==76.&&n0.y>.76&&abs(fitted.x+1.)<.001
             &&fitted.y< -224.438&&fitted.y> -236.402;
        float rough=expressBinder?.801:fitted.w;
        float shine=clamp(.87-rough-.086*grain-.066*dustFilm-.18*salt,.05,1.);
        float vertical=clamp(.44+.55*dot(r,normalize(installedUp)),.0,1.);
        float sun=max(0.,dot(portStar.xyz,r));
        float lobe=pow(sun,mix(12.,285.,shine));
        float polish=pow(sun,844.)*.88*machined;
        vec3 horizon=mix(vec3(.08,.076,.069),vec3(.467,.548,.61),vertical);
        vec3 world=horizon*(.56+.46*direct);
        float nearProbe=portFocus.w*(1.-smoothstep(47.,182.,distance(vPositionW,portFocus.xyz)));
        if(nearProbe>.001){
          world=mix(world,textureLod(portScene,r*vec3(1.,-1.,-1.),.42+rough*4.13).rgb,nearProbe);
        }
        vec3 irradiance=vec3(1.,.843,.691)*(lobe+polish)*direct;
        float roll=(grain-.5)*.083+fine*(dustFilm-.5)*.159+macro*(speck*.169+rain*.173);
        float grime=clamp((.549*salt+.188*dustFilm)*(.46+.42*max(0.,siteN.y)),0.,1.);
        color.rgb*=1.+roll-.404*grime;
        color.rgb=mix(color.rgb,portDust.rgb*(.392+.476*direct),grime*exposureFilm*.414);
        vec3 reflectedStock=world*(.057+.38*edge+.32*machined)+irradiance*.586;
        if(!expressBinder)color.rgb+=shine*reflectedStock;
        if(rubber>.5){
          float braid=.5+.5*cos(1321.*p.x+767.*p.y)*cos(1321.*p.x-767.*p.y);
          color.rgb=color.rgb*.692+world*(.031+.172*edge)+macro*.038*braid*float(stock==73.);
        }
        if(stock==70.){
          float tooth=.73+.27*cos(602.*p.x)*macro;
          color.rgb=baseColor.rgb*(1.12+.76*tooth+.78*ndv)+world*.211;
        }
        if(stock==71.||stock==75.){
          vec3 sky=mix(vec3(.139,.115,.091),vec3(.372,.565,.738),smoothstep(.22,.49,vertical));
          float glints=.61*exp(-81.*abs(vertical-.673))+.21*exp(-47.*abs(vertical-.42));
          vec3 mirror=mix(sky,world,max(.31,nearProbe));
          color.rgb=vec3(.013,.021,.036)+mirror*vec3(.418,.691,.757)*(.62+.751*edge)+.057*color.rgb+irradiance;
          color.rgb+=vec3(.123,.173,.191)*glints;
          if(stock==75.){
            float film=smoothstep(.73,.872,dustFilm*.66+pits*.27+grain*.17);
            float foggy=film*exposureFilm*fine;
            color.a=clamp(.242+.63*edge+.16*foggy+.043*grain,.21,.97);
            color.rgb=mix(mirror*vec3(.682,.911,.969),vec3(.57,.68,.761),foggy*.682)
                    +irradiance+.077*glints+.039*macro*rain;
          }
        }
        if(stock==74.){
          ${botanicalStandard}
          color.rgb*=1.+(.53*speck+.41*(pits-.5))*macro;
        }
        if(stock>=76. && stock<=79. && n0.y>.76){
          int coat=int(stock);
          float coating=fitted.w,span=pixel,brightness=1.,depression=1.,surface=coating;
          vec2 at=siteP.xz,slope=vec2(0.);
          vec3 pavementTint=vec3(1.);
          ${streetWear}
          color.rgb*=sqrt(max(vec3(.01),brightness*depression*pavementTint));
          if(expressBinder){
            // Same filtered contact gradient as finishStock. A grazing
            // lamp picks out the polished binder, not an inlay boundary.
            float sheen=clamp(.87-surface-.086*grain-.066*dustFilm-.18*salt,.05,1.);
            color.rgb+=sheen*reflectedStock;
          }
          color.rgb+=irradiance*.087*(1.-surface)*max(0.,dot(slope,r.xz));
        }
      }
      // Localised weathering follows discontinuities of the underlying
      // metal. Moisture collects above seals and leaves streaks beneath
      // exposed fasteners. The top of a foot plate is much more worn.
      if(stock!=70.&&stock<80.){
        float scar=smoothstep(.47,.72,.319*grain+.427*pits+.254*dustFilm+.169*speck);
        float flake=edgeTrace.y*scar;
        float rivulet=edgeTrace.z*smoothstep(.418,.893,.616*grain+.364*dustFilm+.137*rain);
        float beads=edgeTrace.x*(.53+.68*scar);
        float oxidized=smoothstep(.487,.649,dustFilm+.126*rain)*edgeTrace.x;
        float feet=1.-smoothstep(-.04,.533,siteP.y+.124*pits-.106*grain);
        float saline=exposureFilm*(.63*feet+.356*flake+.251*oxidized+.31*rivulet);
        float frost=smoothstep(.86,.99,siteN.y)*(.256+scar*.54)*exposureFilm;
        color.rgb*=1.-rivulet*.44-oxidized*.162-clamp(beads*.71,0.,.494);
        color.rgb+=vec3(.139,.147,.151)*flake*(.64+.37*direct);
        color.rgb=mix(color.rgb,portDust.rgb*(.452+.317*direct),min(.73,(saline+frost)*(.38+.62*scar)));
        color.rgb*=1.-.77*feet*(1.-smoothstep(.0,.169,siteP.y));
      }
    }
  }
#endif
`
