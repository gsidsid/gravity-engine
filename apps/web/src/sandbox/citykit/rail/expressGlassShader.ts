// Retain the laminate V band and signed passenger U. These spans fit
// between the general glass, road cabin and atlas codes. The shader and
// the carriage drawing use the same encoding, including in far batches.
export const saloonU = [0.21875, 0.0234375] as const
export const drivingU = [0.53125, 0.1875] as const

export const expressPane = String.raw`
    bool railCab=coatId==3.&&vDiffuseUV.x>.515625&&vDiffuseUV.x<.734375;
    bool railCoach=coatId==3.&&vDiffuseUV.x<-.214&&vDiffuseUV.x>-.247;
    if(railCoach)q.x=(-vDiffuseUV.x-${saloonU[0]})/${saloonU[1]};
    if(railCab)q.x=(vDiffuseUV.x-${drivingU[0]})/${drivingU[1]};
`

// serviceStock stores each carriage in metres, transverse X, vertical
// Y, longitudinal Z. Trace an empty compartment in those coordinates.
// The view meets a seat, light or bulkhead at its own depth. Both eyes
// see the same cabin across seams, independent of the instance's bearing.
export const expressView = String.raw`
        float reach=1.-smoothstep(.046,.244,pixel);
        vec3 transmitted=railCab?vec3(.081,.131,.147):vec3(.221,.251,.236);
        if(reach>0.){
          float aa=.006+min(.147,1.11*pixel);
          bool endGlass=railCab&&componentP.z>10.;
          vec3 face=normalize(vec3(normalW.x,0.,normalW.z));
          vec3 lateral=endGlass?cross(vec3(0.,1.,0.),face):face*sign(componentP.x);
          vec3 axis=cross(lateral,vec3(0.,1.,0.));
          vec3 sight=-viewDirectionW;
          vec3 rayLocal=vec3(dot(sight,lateral),sight.y,dot(sight,axis));
          // The near glass is outside the interior box. Use the far
          // intersection in each dimension, including the roof and floor.
          vec3 extent=vec3(2.171,1.324,railCab?1.95:9.826);
          vec3 centre=vec3(0.,2.674,railCab?8.422:0.);
          vec3 dirSign=step(vec3(0.),rayLocal)*2.-1.;
          vec3 farPlane=(extent-(componentP-centre)*dirSign)/max(vec3(.001),abs(rayLocal));
          float depth=max(.0,min(farPlane.x,min(farPlane.y,farPlane.z)));
          vec3 wallPoint=componentP+rayLocal*depth;
          bool endWall=farPlane.z<min(farPlane.x,farPlane.y);
          bool lid=farPlane.y<min(farPlane.x,farPlane.z);
          vec2 panel=vec2(endWall?wallPoint.x:wallPoint.z,wallPoint.y);
          float bay=abs(fract(panel.x/1.61)-.5)*1.61;
          float headlight=1.-smoothstep(.016,.052+aa,abs(panel.y-3.76));
          vec3 inside=vec3(.063,.095,.117);
          if(lid){
            float lamp=1.-smoothstep(.039,.081+aa,abs(abs(wallPoint.x)-1.067));
            float sillJoint=smoothstep(.006,.034+aa,abs(fract(wallPoint.z/2.656)-.5));
            inside=wallPoint.y>3.?vec3(.14,.159,.154)+
              vec3(.964,.807,.576)*lamp*sillJoint:vec3(.046,.058,.064);
          }else{
            // A glazed divider and its frame on the rear of the cab.
            // Each opposing window is spectrally cooler than the cove.
            float opening=1.-smoothstep(-aa,aa,max(bay-.573,abs(panel.y-3.069)-.479));
            if(endWall){
              float jamb=abs(abs(panel.x)-.77);
              opening=(1.-smoothstep(.035,.064+aa,jamb))*.41;
              float leaf=max(abs(panel.x)-.487,abs(panel.y-3.039)-.511);
              opening+=.46*(1.-smoothstep(-aa,aa,leaf));
            }
            inside+=vec3(.141,.214,.242)*opening;
            float wash=1.-smoothstep(.02,.646,abs(panel.y-3.691));
            inside+=vec3(.497,.394,.264)*(.29*wash+.88*headlight);
            if(!railCab&&!endWall){
              float rail=1.-smoothstep(.014,.031+aa,abs(panel.y-2.469));
              float railJoint=smoothstep(.009,.042+aa,abs(fract(panel.x/1.61)-.5));
              inside+=vec3(.137,.149,.141)*rail*railJoint;
            }
          }
          // Project the near row separately. The paired door wells keep
          // their 2.04 m aisle and the driver's seat clears the console.
          float across=endGlass?rayLocal.z:rayLocal.x;
          float invD=1./max(.072,abs(across));
          float seatDepth=(endGlass?componentP.z-8.63:abs(componentP.x)-(railCab?1.042:1.537))*invD;
          vec3 seat=componentP+rayLocal*seatDepth;
          if(seatDepth<depth){
            float row=abs(fract((seat.z+.332)/1.273)-.5)*1.273;
            if(railCab)row=endGlass?abs(abs(seat.x)-1.042):abs(seat.z-8.63)*2.37;
            float shoulder=railCab?2.931:2.613;
            float pad=max(row-.295,seat.y-shoulder+.043);
            float top=max(row-.207,abs(seat.y-shoulder-.067)-.097);
            float profile=1.-smoothstep(-aa,aa,min(pad,top));
            if(!railCab)profile*=smoothstep(1.061,1.169,abs(abs(seat.z)-5.324));
            vec3 hide=vec3(.039,.066,.078);
            hide+=vec3(.164,.193,.193)*(1.-smoothstep(.019,.04+aa,abs(seat.y-shoulder+.131)));
            inside=mix(inside,hide,profile);
          }
          if(railCab){
            // Pale instrument spill and two independent status repeaters.
            float deskDepth=(endGlass?componentP.z-9.81:abs(componentP.x)-1.251)*invD;
            vec3 desk=componentP+rayLocal*deskDepth;
            float unit=endGlass?abs(abs(desk.x)-1.036):abs(desk.z-9.721);
            float stand=max(unit-.412,desk.y-2.824);
            float readout=max(unit-.342,abs(desk.y-2.752)-.035);
            if(deskDepth<depth){
              vec3 controls=vec3(.027,.056,.069)+vec3(.229,.586,.573)*(1.-smoothstep(-aa,aa,readout));
              inside=mix(inside,controls,1.-smoothstep(-aa,aa,stand));
            }
          }else{
            float railDepth=(abs(componentP.x)-1.791)*invD;
            vec3 pole=componentP+rayLocal*railDepth;
            if(railDepth<depth){
              float handrail=min(abs(abs(abs(pole.z)-5.324)-1.162),abs(abs(pole.z)-1.664));
              float grab=1.-smoothstep(.016,.036+aa,handrail);
              inside=mix(inside,vec3(.546,.374,.184),grab);
            }
          }
          transmitted=mix(transmitted,inside,reach);
        }
        float transmission=(1.-graze)*(1.-.74*seal);
        glazing=glazing*(1.-.56*transmission)+transmitted*transmission;
        roadWindow=vec4(transmitted*transmitted*transmission,1.-seal*closeSkin);
`
