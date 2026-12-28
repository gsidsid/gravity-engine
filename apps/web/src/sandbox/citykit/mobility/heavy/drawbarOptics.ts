// Snippets enter the existing opaque road-window pass, in the same cab
// frame as the seat and buck. Only an open aperture onto working plant
// sees the outside structures. No second transparent draw or scene taps.
export const outsidePlant = String.raw`
            if(single&&aperture>0.){
              if(job==1&&!side&&D.z<-.03){
                // Suction bell end, first shoulder and full hopper. Sample
                // in the frame of the tank, 23 mm off the glass centre.
                vec2 lead=P.xy+vec2(offsetX,0.)+D.xy*((-.123-P.z)*inv.z);
                vec2 stepZ=-D.xy*inv.z;
                vec2 a=abs(lead-vec2(0.,1.381))-vec2(.579,.314);
                vec2 c=abs(lead+.198*stepZ-vec2(0.,1.457))-vec2(.793,.539);
                vec2 b=abs(lead+.48*stepZ-vec2(0.,1.503))-vec2(.869,.614);
                float cap=max(max(a.x,a.y),.7071*(a.x+a.y+.078));
                float shoulder=max(max(c.x,c.y),.7071*(c.x+c.y+.112));
                float binWall=max(max(b.x,b.y),.7071*(b.x+b.y+.177));
                float cover=min(cap,min(shoulder,binWall));
                float rim=1.-smoothstep(.007,.023+aa,abs(cap));
                float glint=.04*smoothstep(1.27,1.73,lead.y)+.038*smoothstep(-.13,.04,cap);
                vec3 bin=lotCode>=42.?vec3(.223,.145,.091):
                  lotCode>=21.?vec3(.30,.134,.072):vec3(.082,.197,.181);
                outside=mix(outside,(bin*(.72+.28*bank)+glint+.066*rim)*(.131+.869*roadDay),
                  1.-smoothstep(-aa,aa,cover));
              }else if(job==2&&side&&D.x>.04){
                // The half-width tractor's driver sits to the left.
                // Look over the pack where the line clears the cowl.
                float atWall=(.333-offsetX-P.x)*inv.x;
                vec2 yz=P.yz+D.yz*atWall;
                vec2 p=abs(yz-vec2(1.301,1.695))-vec2(.29,.737);
                float cowl=max(max(p.x,p.y),.7071*(p.x+p.y+.062));
                vec2 top=P.yz+D.yz*(atWall+.378*inv.x);
                vec2 hood=abs(top-vec2(1.302,1.738))-vec2(.27,.83);
                float cover=min(cowl,max(hood.x,hood.y));
                float joint=1.-smoothstep(.008,.017+aa,abs(abs(yz.y-1.685)-.526));
                float lid=1.-smoothstep(.012,.031+aa,abs(yz.x-1.516));
                vec3 bankSkin=vec3(.124,.138,.139)+.052*joint+.103*lid;
                if(lotCode>=42.){
                  // Side elevation of the cyclonic intake and its cap.
                  float a=max(abs(top.y-1.292)-.212,top.x-1.81);
                  float d=max(abs(top.y-1.292)-.244,abs(top.x-1.891)-.031);
                  cover=min(cover,min(a,d));
                  if(cowl>.0)bankSkin=vec3(.184,.164,.133)+.103*step(.0,-d);
                }else{
                  float cap=lotCode>=21.?max(abs(top.y-1.736)-.262,top.x-1.647):
                    max(abs(top.y-1.681)-.544,top.x-1.812);
                  cover=min(cover,max(cap,1.466-top.x));
                }
                outside=mix(outside,bankSkin*(.173+.827*roadDay),1.-smoothstep(-aa,aa,cover));
              }else if(job==2&&!side&&D.z<-.03){
                // Paired air connections on the rear retention bridge.
                vec2 yz=P.xy+vec2(offsetX,0.)+D.xy*((.711-P.z)*inv.z);
                float coupler=abs(abs(yz.x)-.298);
                float top=max(coupler-.1135,abs(yz.y-1.195)-.219);
                vec3 yoke=vec3(.097,.113,.119)+.099*(1.-smoothstep(.026,.041+aa,coupler));
                outside=mix(outside,yoke*fill,1.-smoothstep(-aa,aa,top));
              }
            }
`

// This wall faces the reefer's compressor compartment. A duct and the
// straps around the removable quilt replace the vacant window opening.
export const insulation = String.raw`
            if(job==5&&!side&&D.z<0.){
              vec2 p=vec2(hit.x,hit.y-1.746);
              float duct=abs(p.x-.491);
              float fold=abs(fract(p.y*6.25+.5)-.5)*.16;
              float seam=1.-smoothstep(.002,.007+aa,fold);
              float belt=1.-smoothstep(.013,.026+aa,abs(abs(p.x)-.72));
              float lid=1.-smoothstep(.109,.118+aa,duct);
              float grille=1.-smoothstep(.007,.014+aa,abs(fract(p.y*23.5)-.5)*.04255);
              grille*=1.-smoothstep(-aa,aa,max(duct-.068,abs(p.y-.134)-.088));
              vec3 quilt=vec3(.19,.223,.228)*(.82+.147*t-.36*seam-.47*belt);
              vec3 cover=vec3(.102,.131,.146)+.057*smoothstep(.063,.105,duct)-.091*grille;
              cabin=mix(quilt,cover,lid)*fill;
            }
`

// Hydraulic control console, short drawbar brake and insulated chiller
// recorder. Derive the first hit on a sheared six-sided casting. Its base
// stands on the same sill as the driver's seat. All detail follows the
// hit in metres, even when seen through the opposite window.
export const consoleBox = String.raw`
          if(single&&aa<.038){
            vec3 size=job==1?vec3(.192,.215,.177):job==2?vec3(.106,.182,.148):vec3(.238,.226,.189);
            vec3 pedestal=job==1?vec3(.305,1.286,.809):
              job==2?vec3(.389,1.352,1.576):vec3(.508,1.475,1.643);
            vec3 o=P-pedestal;
            vec3 lineDir=D;
            float tilt=job==1?.269:job==2?.34:-.062;
            o.y-=tilt*o.z;
            lineDir.y-=tilt*D.z;
            float sense=lineDir.y<0.?-1.:1.;
            vec3 turn=vec3(dir.x,sense,dir.z);
            vec3 dv=vec3(inv.x,sense/max(abs(lineDir.y),.0002),inv.z);
            vec3 a=(-o-turn*size)*dv,c=(-o+turn*size)*dv;
            float t=max(max(a.x,a.y),a.z);
            float farT=min(min(c.x,c.y),c.z);
            if(t>.0&&t<min(closest,farT)){
              // Edge returns on the cast side, gasket and removable lid.
              vec3 v=o+t*lineDir;
              bool top=a.y>=max(a.x,a.z);
              vec2 d=top?v.xz:vec2(a.x>a.z?v.z:v.x,v.y);
              vec2 extent=top?size.xz:vec2(a.x>a.z?size.z:size.x,size.y);
              vec2 side=abs(d)-extent;
              float border=max(side.x,side.y);
              float edge=1.-smoothstep(.002,.012+aa,abs(border));
              float gasket=1.-smoothstep(.002,.008+aa,abs(border+.018));
              vec3 ink=job==1?vec3(.521,.262,.068):job==2?vec3(.448,.192,.109):vec3(.124,.457,.636);
              vec3 base=job==5?vec3(.261,.291,.302):vec3(.119,.144,.148);
              vec3 housing=base*(.84+.91*edge-.45*gasket);
              vec3 lit=vec3(0.);
              if(top){
                vec2 point=d-vec2(0.,.023);
                float panel=max(abs(point.x)-extent.x+.027,abs(point.y)-extent.y+.061);
                float inset=1.-smoothstep(-aa,aa,panel);
                housing=mix(housing,vec3(.047,.058,.063),inset);
                if(job==1){
                  // A pressure dial, its safety stop and two spool keys.
                  vec2 dial=d-vec2(-.064,.031);
                  float arc=1.-smoothstep(.004,.011+aa,abs(length(dial)-.058));
                  float stop=1.-smoothstep(.031,.04+aa,length(d-vec2(.107,.071)));
                  float key=1.-smoothstep(-aa,aa,max(abs(abs(d.x)-.059)-.044,abs(d.y+.112)-.016));
                  housing+=vec3(.56,.085,.022)*stop+.12*key;
                  lit=ink*(arc*.81+key*.36);
                }else if(job==2){
                  float lever=1.-smoothstep(.011,.022+aa,abs(d.x+.028));
                  float gate=1.-smoothstep(-aa,aa,max(abs(d.x+.028)-.043,abs(d.y+.026)-.035));
                  housing+=vec3(.146*lever)+ink*gate;
                  lit=ink*(1.-smoothstep(.007,.016+aa,abs(d.x-.034)))*inset;
                }else{
                  float tick=1.-smoothstep(.003,.008+aa,abs(fract(d.x*31.)-.5)*.03226);
                  float strip=1.-smoothstep(.009,.018+aa,abs(d.y-.041));
                  lit=ink*inset*(.29+.53*strip+.155*tick);
                }
              }else{
                float lip=1.-smoothstep(.004,.011+aa,abs(v.y-size.y+.044));
                float latch=1.-smoothstep(-aa,aa,max(abs(d.x)-.029,abs(v.y-size.y+.069)-.022));
                float slot=1.-smoothstep(-aa,aa,max(abs(d.x)-extent.x+.038,abs(v.y+.019)-.037));
                float rib=1.-smoothstep(.003,.009+aa,abs(fract(d.x*49.)-.5)*.0204);
                housing=base*(.71+.761*edge-.492*gasket-.479*slot*rib)+ink*lip+.168*latch;
                lit=ink*.219*lip;
              }
              float share=(1.-smoothstep(.018,.038,aa))*smoothstep(.0,aa*2.,farT-t);
              vec3 bay=housing*fill+lit*(.63+night*.26);
              cabin=mix(cabin,bay,share);
            }
          }
`
