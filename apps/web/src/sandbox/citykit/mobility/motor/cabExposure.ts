// A single incident direction in the car's own frame. It is carried
// through the glass chord, so neither banking nor rebasing the scene
// changes the seat seen through two adjacent window openings.
export const cabSun=String.raw`
          vec3 daylightRay=vec3(0.,1.,0.);
          float beamLight=0.;
          bool streetSeat=motorLights.y<0.&&motorLights.x<3.5&&
            (job==0||job==4)&&!enclosed;
          #ifdef LUMEN
            vec3 solar=paneSun.xyz;
            float beamFlux=clamp(paneSun.w*.67,0.,1.);
          #else
            vec3 solar=portStar.xyz;
            float beamFlux=clamp(portStar.w,0.,1.);
          #endif
          if(streetSeat&&solar.y>0.&&min(dot(nw,nw),dot(nl,nl))>.9){
            vec3 s=solar*inversesqrt(max(dot(solar,solar),.00001));
            vec3 tw=normalize(dw),tl=normalize(dl);
            daylightRay=tl*dot(tw,s)+cross(nl,tl)*dot(cross(nw,tw),s)+nl*dot(nw,s);
            beamLight=smoothstep(.037,.215,solar.y)*beamFlux;
          }
`

// Window reveals shade the crown of each head restraint. A low sun
// enters only through the upper side opening, windscreen or backlight.
// Solve once on a visible pad. No march through the surrounding mesh.
export const cabExposure=String.raw`
                if(streetSeat){
                  float incident=0.;
                  if(beamLight>0.){
                    vec3 S=daylightRay;
                    float lateral=S.x<0.?-1.:1.;
                    float clear=sash.z-sash.w*settle-lateral*point.x;
                    float sideRun=max(.0,clear)/max(.0001,abs(S.x)+sash.w*S.y/spanY);
                    // Near the end of the roof the windscreen tapers
                    // in both height and width. Use the physical rake.
                    vec2 chord=ends.xy+rake*(point.y-(cabinID!=0||riva?screenY.xy:vec2(sash.x)));
                    vec2 run=max(vec2(0.),(chord-point.z)*vec2(-1.,1.))/
                      max(vec2(.0001),(S.zz-rake*S.y)*vec2(-1.,1.));
                    float endRun=min(run.x,run.y);
                    float travel=min(5.,min(sideRun,endRun));
                    vec3 strike=point+travel*S;
                    float edge=min(strike.y-sash.x,sash.y-strike.y);
                    float feather=.018+.047*travel+1.6*aa;
                    float pane=smoothstep(.018-feather,.051+feather,edge);
                    // Exclude the ends of the glass where the two
                    // openings meet the thick front and rear posts.
                    float post=abs(sideRun-endRun);
                    pane*=smoothstep(.057,.149+feather,post);
                    if(sideRun<endRun&&cabinID!=10&&cabinID!=17){
                      float upright=job==4?-.21:-.152;
                      float steel=abs(strike.z-upright+.038*(strike.y-sash.x));
                      pane*=smoothstep(.027,.094+feather,steel);
                    }
                    incident=pane*max(.0,dot(S,paddingNormal))*beamLight;
                  }
                  // Between the seats very little sky clears either
                  // shoulder. Their outboard cheeks see the pavement
                  // below and the upper rim sees the cold roof lining.
                  float cheek=max(.0,sign(point.x)*paddingNormal.x);
                  float crown=1.-smoothstep(.061,.259,headroom);
                  float indirect=.68+.20*cheek*sideSky-.14*crown;
                  float facing=clamp(.61+.55*sideSky+.31*endSky,.46,1.);
                  float under=smoothstep(-.017,.265,point.y-seatBottom);
                  vec3 room=mix(vec3(.746,.762,.817),vec3(.981,1.,1.036),under);
                  room*=indirect*facing;
                  room+=incident*vec3(.564,.469,.367);
                  upholstery*=mix(vec3(1.),room,roadDay);
                }
`

// The two glass crossings in a clear ray are handled by the thin
// transmission draw. A ray terminating inside crosses one laminate.
// Let its image lose contrast as it travels under the opposite header.
// Do this after the nearest chair, web, instrument or pillar has won.
export const cabContrast=String.raw`
          if(streetSeat){
            bool clears=exitPane>0.&&closest>=exitPane;
            float distanceMask=clears?0.:smoothstep(.563,1.28,closest);
            float upper=smoothstep(.72,.986,(P.y-sash.x)/spanY);
            float angle=clamp(abs(dot(nl,D)),0.,1.);
            float pathLength=inversesqrt(.552+.448*angle*angle);
            vec3 solarTint=flank?vec3(.847,.923,.956):vec3(.954,.979,.988);
            float shade=1.-distanceMask*(flank?.26:.19)-.135*upper;
            float amount=roadDay*closeSkin;
            cabin*=mix(vec3(1.),shade*pow(solarTint,vec3(pathLength)),amount);
          }
`
