import type { Works } from '../../port/kit'

// The body and both plugs run on different transforms. Mark only the
// opaque sides of the passage cut into that body. Retain substance U and
// the actual UVs on the grating, door glass, safety label and emitters.
export function passageSurfaces(g: Works, first: number, side: number, ice: boolean) {
  const { uv } = g.g.content()
  // Four exact binary fractions above the equipment band at V = -1.76.
  const v = -1.125 - (side < 0 ? 0.125 : 0) - (ice ? 0.25 : 0)
  for (let i = 2 * first; i < uv.length; i += 2)
    if (uv[i] < -0.5 && uv[i + 1] === -1) uv[i + 1] = v
}

// The physically modelled landing in rollingStock.passage meets the
// optical one in railTrim at the edges of the opening. Evaluate only on
// the interior shells. A lamp sprite drawn at the centre of the car would
// be visible through its roof or a closed plug.
export const passageLight = String.raw`
#if defined(INTERCITY_TRACK) && defined(THIN_INSTANCES) && defined(DIFFUSE) && !defined(MOTOR_TRACTION) && !defined(CITY_SHAPES) && !defined(PROFILE_PANES)
  {
    #ifdef LUMEN
      vec3 roomP=lumenP;
      vec3 roomN=n;
      float pitchRoom=max(length(dpx),length(dpy));
    #else
      vec3 roomP=componentP;
      vec3 dxRoom=dFdx(roomP),dyRoom=dFdy(roomP);
      float pitchRoom=max(length(dxRoom),length(dyRoom));
      vec3 roomN=cross(dxRoom,dyRoom);
      roomN*=inversesqrt(max(1e-22,dot(roomN,roomN)));
    #endif
    bool pigment=vDiffuseUV.x<-.5&&vDiffuseUV.y< -1.10&&vDiffuseUV.y> -1.53;
    // Tile 28 is the actual checker plate on top of the pressed floor.
    bool checker=vDiffuseUV.y>.875&&vDiffuseUV.x>.0&&vDiffuseUV.x<.25&&
      abs(roomP.y-1.259)<.002&&abs(abs(roomP.z)-7.19)<.67&&abs(roomP.x)<1.68;
    if(pigment||checker){
      float issue=checker?0.:floor(-8.*vDiffuseUV.y-8.5);
      float side=checker?sign(roomP.x):1.-2.*mod(issue,2.);
      float polar=checker?.5:step(1.5,issue);
      float sideZ=roomP.z>0.?1.:-1.;
      vec3 P=vec3(side*roomP.x,roomP.y,sideZ*roomP.z-7.19);
      vec3 axis=roomN*vec3(side,1.,sideZ);
      if(P.x> -1.91&&P.x<2.398&&P.y>1.233&&P.y<3.817&&abs(P.z)<1.092){
        // Recessed fluorescent pair at Y 3.777, half spacing 470 mm.
        // A broad diffuser supplies the low indirect lobe. The skirts
        // pick up a separate, shorter amber return from the marker rails.
        vec3 D=vec3(clamp(P.x,-1.614,2.256),3.777,sign(P.z)*.47)-P;
        float d2=dot(D,D);
        float incidence=max(.0,dot(D,axis))*inversesqrt(.117+d2);
        float spill=(.071+.344*incidence)/(1.+d2*.617);
        float recess=smoothstep(-1.885,-1.417,P.x)*(1.-smoothstep(2.051,2.398,P.x));
        float apronWash=1.-smoothstep(.0,.489,abs(P.y-1.267));
        float edge=1.-smoothstep(.0,.354,abs(abs(P.z)-.832));
        float wash=(.052+spill)*(.69+.31*recess);
        vec3 lamp=mix(vec3(1.,.769,.557),vec3(.838,.928,1.),polar);
        vec3 incident=lamp*wash+vec3(1.,.527,.112)*(.119*apronWash*edge);
        #ifdef LUMEN
          vec3 matte=albedo*(1.-metal*.41)*ao;
        #else
          vec3 matte=pow(max(baseColor.rgb,vec3(0.)),vec3(2.2));
        #endif
        vec3 bounced=incident*matte;
        // Match the closed-leaf access reader, scar stripe and catches at
        // the actual panel station. Restrict all ink to its inward face.
        if(abs(abs(P.z)-.823)<.003&&abs(axis.z)>.96){
          vec2 p=vec2(abs(P.x-.144)-1.055,P.y-2.714);
          float aa=clamp(.6*pitchRoom,.001,.067);
          float sharp=1.-smoothstep(.014,.054,aa);
          float band=1.-smoothstep(.043,.064+aa,abs(P.y-2.254));
          vec2 window=p-vec2(.0,.075);
          float reader=max(abs(window.x)-.109,abs(window.y)-.179);
          float panel=1.-smoothstep(-aa,aa,reader);
          float scan=1.-smoothstep(.012,.023+aa,max(abs(window.x)-.063,abs(window.y-.079)));
          float ring=1.-smoothstep(.005,.014+aa,abs(length(window+vec2(.0,.038))-.047));
          float catchEdge=abs(max(abs(p.x)-.307,abs(p.y+.521)-.042));
          float catches=1.-smoothstep(.008,.016+aa,catchEdge);
          vec3 relay=mix(vec3(.104,.665,.587),vec3(.167,.497,.879),polar);
          vec3 bind=mix(vec3(.289,.146,.061),vec3(.134,.241,.268),polar);
          bounced=mix(bounced,bind*.43,band);
          bounced=mix(bounced,vec3(.009,.012,.017),panel);
          bounced+=sharp*(relay*(.289*scan+.113*ring)+lamp*(.103*catches));
          #ifdef LUMEN
            albedo*=1.-.86*panel-.29*band;
          #else
            color.rgb*=1.-.86*panel-.29*band;
          #endif
        }
        #ifdef LUMEN
          glow+=bounced*mix(.181,1.,smoothstep(-.042,.148,paneSun.y));
        #else
          color.rgb=sqrt(color.rgb*color.rgb+bounced);
        #endif
      }
    }
  }
#endif
`
