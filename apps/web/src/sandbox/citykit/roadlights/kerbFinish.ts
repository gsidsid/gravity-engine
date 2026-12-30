// Only the street cantilevers in urban/lantern. Their two material
// numbers are switched as a group with the corresponding source list.
// Work after the glass/stock split, before any incident city lighting.
export const kerbFinish=String.raw`
#if defined(PORT_FACE) && !defined(CITY_SHAPES) && !defined(MOTOR_TRACTION)
if(fitted.x>235.54&&fitted.x<247.46&&fitted.y> -158.5&&fitted.y< -145.5){
  float codeLamp=floor(fitted.x+.5);
  float climateLamp=floor(.25*(codeLamp-236.));
  float kit=codeLamp-236.-4.*climateLamp;
  bool alpine=climateLamp==0.,north=climateLamp==1.,desert=climateLamp==2.;
  float across=(fitted.x-codeLamp)*3.125;
  float railZ=fitted.y+151.;
  float facing=clamp(dot(nCity,viewDirectionW),0.,1.);
  float metres=1./max(.01,gl_FragCoord.w*1012.);
  float lodSize=metres/max(.209,facing);
  if(kit==3.){
    // Glazed apertures. Copper uses linear multi-die slots in
    // silvered channels. Range has a split bank of fluted bowls.
    // The sealed Frost tray shows its three long heater windows.
    float group=floor(.5-railZ/3.);
    vec2 uv=.5+.5*vec2(across,railZ+3.*group);
    float lens=.542,scatter=.26,catchLight=.201;
    if(lodSize<.182){
      vec2 count=desert?vec2(3.,group>1.?2.:3.):
                 north?vec2(1.,group>1.?2.:3.):vec2(2.,group>1.?3.:5.);
      vec2 here=abs(fract(uv*count)-.5);
      float grainSize=clamp(lodSize*2.78,.009,.306);
      float edge=.5-max(abs(uv.x-.5),abs(uv.y-.5));
      float cut=smoothstep(.007-grainSize*.4,.039+grainSize*.4,edge);
      float m=max(here.x,here.y);
      float bowl=desert?max(m,length(here*vec2(.886,.689))):
                 north?max(m,length(here*vec2(.841,.839))):length(here*vec2(1.089,.916));
      float wall=1.-smoothstep(.317-grainSize,.477+grainSize,bowl);
      float disk=1.-smoothstep(.067-grainSize,.221+grainSize,bowl);
      float flute=abs(fract(uv.x*(north?19.:desert?11.:14.))-.5);
      float ridge=(1.-smoothstep(.016,.091,flute))*(1.-smoothstep(.004,.019,lodSize));
      float polish=1.-smoothstep(.021,.057+grainSize,abs(bowl-.328));
      float broad=1.-smoothstep(.024,.11,lodSize);
      scatter=mix(scatter,wall,broad)*cut;
      lens=mix(lens,.076+.452*wall+.691*disk+.139*polish-.102*ridge,broad)*cut;
      catchLight=mix(catchLight,.16*ridge+.396*polish+.276*disk,broad)*cut;
    }
    vec3 backing=north?vec3(.285,.333,.359):desert?vec3(.327,.301,.238):vec3(.213,.293,.286);
    if(fitted.z>70.5){
      // An open relay leaves a passive reflector. Write exact zero
      // to its source channel, before cityLight adds incident light.
      // The glass remains in the daylight and reflection passes.
      gl_FragColor.rgb=vec3(0.);
      vec3 seatGlass=backing*(.67+.516*scatter)+vec3(.52,.483,.419)*catchLight;
      lumenBase.rgb=mix(seatGlass,lumenBase.rgb,.071);
      lumenBase.a=.12+.187*(1.-scatter)-.084*catchLight;
    }else{
      float throwShape=.681+.414*smoothstep(.04,.612,facing);
      vec3 watts=unpack(gl_FragColor.rgb);
      gl_FragColor.rgb=pack(watts*max(0.,lens)*(.244*throwShape/max(1.,citySun.w)));
      lumenBase.rgb=mix(.39*backing,.736*lumenBase.rgb,scatter);
      lumenBase.a=.187+.154*(1.-scatter);
    }
  }else if(metres<.135){
    float reach=1.-smoothstep(.038,.135,metres);
    float nearSteel=1.-smoothstep(.008,.041,lodSize);
    vec3 surfaceNormal=normalize(lumenN);
    vec2 pLamp=abs(surfaceNormal.y)>.62?lumenP.zx:
      vec2(abs(surfaceNormal.x)>.57?lumenP.z:lumenP.x,lumenP.y);
    float batch=siteNoise(siteP.xz*.176+siteP.y*.026);
    float pattern=siteNoise(pLamp*vec2(6.631,2.277)+batch);
    float scab=siteNoise(pLamp*vec2(31.2,6.781)-.461*pattern+batch);
    float drag=.5;
    if(nearSteel>.001)drag=siteNoise(pLamp*vec2(117.,26.82)+scab*.651);
    float fold=smoothstep(.782,.997,abs(across));
    float abrasion=fold*(.32+.506*scab+.173*drag);
    float bracket=kit==2.?1.:0.;
    float serviceLamp=railZ<-.225?1.:0.;
    float junction=serviceLamp>.5?(alpine?4.109:north?3.949:4.599):
                    (alpine?6.384:north?6.687:7.479);
    float r=abs(pLamp.x-(serviceLamp>.5?-.101:alpine?.088:north?.137:.091));
    float run=junction-lumenP.y;
    float trace=(1.-smoothstep(.022,.139,abs(r-.049+.046*(scab-.46))))*
      smoothstep(-.076,.01,run)*(1.-smoothstep(.136,.709,run))*
      (.46+.707*scab)*(1.-bracket)*abs(surfaceNormal.x);
    float d=bracket*.056+.164*pattern+.113*(drag-.337)+.122*scab+.297*trace;
    float exposed=clamp(.231+.594*surfaceNormal.y+.163*fold+.196*pattern,0.,1.);
    float darkSeat=0.;
    if(bracket>.5){
      float mid=railZ<0.?(alpine?-1.33:north?-1.22:-1.26):
        railZ>3.?(alpine?3.83:north?3.77:3.84):(alpine?2.44:north?2.25:2.27);
      float span=railZ<0.?(alpine?.78:north?.84:.92):
        railZ>3.?(alpine?1.22:north?1.13:1.21):(alpine?1.09:north?1.19:1.1);
      darkSeat=1.-smoothstep(.013,.096,abs(abs(lumenP.z-mid)-.229*span));
    }
    vec3 filmTone=alpine?vec3(.265,.251,.219):north?vec3(.588,.59,.564):vec3(.569,.403,.256);
    float grit=d*exposed*(desert?.632:.297);
    vec3 paintLamp=mix(lumenBase.rgb,filmTone,grit);
    paintLamp*=1.132-.546*d-.316*trace-.267*darkSeat;
    paintLamp+=vec3(.139,.147,.152)*abrasion*(.42+.58*nearSteel);
    lumenBase.rgb=mix(lumenBase.rgb,clamp(paintLamp,0.,1.),reach);
    lumenBase.a=clamp(lumenBase.a+reach*(.21*d-.231*abrasion-.079),.112,.93);
    lumenMeta.b*=1.-reach*min(.438,.11*d+.286*trace);
    if(citySun.y<-.01745241){
      // The reflected kerb pool follows the undersides of the rail
      // and its fasteners. Return only the cool sky on the upper fold.
      float openTop=2.*nCity.y*facing-viewDirectionW.y;
      float skyEdge=1.-smoothstep(.019,.134+lumenBase.a*.32,abs(openTop-.087));
      float lane=1.-smoothstep(-.628,.243,openTop);
      float grazing=1.-facing;
      grazing*=grazing;
      float raw=(fitted.z>64.5&&fitted.z<66.5)?1.:.42;
      float reflectance=(.42+.97*abrasion+.732*grazing)*raw;
      float under=max(0.,-surfaceNormal.y);
      float level=clamp((lumenP.y-1.3)*.33,0.,1.);
      float dusk=1.-smoothstep(-.105,-.01745241,citySun.y);
      vec3 laneColor=serviceLamp>.5?vec3(1.,.733,.479):
          alpine?vec3(.732,.98,.922):vec3(1.,.742,.416);
      vec3 body=lumenBase.rgb*lumenBase.rgb;
      vec3 steelGlow=laneColor*(body*(.014+.034*under)+(.004*lane+.011*bracket)*reflectance);
      steelGlow+=vec3(.589,.768,1.)*reflectance*(.016*skyEdge+.004*abrasion);
      gl_FragColor.rgb=pack(unpack(gl_FragColor.rgb)+steelGlow*
        (lumenMeta.b*dusk*reach*level/max(1.,citySun.w)));
    }
  }
}
#endif
`
