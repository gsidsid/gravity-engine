// Vesper two-plus-two. The long front yoke is integral with the pressed
// shell, with an adjustable lumbar pad but no freestanding head restraint.
// A low spring-return bolster over the rear bulkhead leaves the backlight
// clear. Coordinates here are metres about the same heel as vesperTub.
export const coupeForm=String.raw`
              if(rotTrim){
                if(rest&&!second)break;
                if(rest){
                  centre.y=.376;
                  centre.z=.006;
                  size=vec3(.124,.051,.056);
                }else{
                  size=second?vec3(.193,.163,.086):vec3(.222,.261,.109);
                  centre.y=size.y;
                }
              }
`

// At low incidence a ray can enter over the centre hollow and cross
// to the other bolster before a fixed-length distance walk converges.
// Bound its first contact against BOTH sloping cheeks. Use the lowest
// shoulder taper along this ray so that the bound stays conservative.
// Only the close coupe front seats require this extra intersection.
export const coupeRoll=String.raw`
                  if(rotTrim&&!rest){
                    bool sideHit=!second&&abs(chairD.x)>.5;
                    if(sideHit&&distanceToPad==0.){
                      float span=leave-t;
                      float lowY=r.y+min(0.,span*chairD.y);
                      float rise=clamp(lowY-.002,0.,.163);
                      float depth=size.z-.119*rise;
                      float sideGap=abs(r.x)+.579*rise-size.x;
                      float advance=max(0.,sideGap)/abs(chairD.x);
                      if(r.z>depth-.026){
                        vec2 gap=r.z-depth+.311*(.147+vec2(r.x,-r.x));
                        vec2 speed=-chairD.z+.311*vec2(-chairD.x,chairD.x);
                        vec2 travel=gap/max(vec2(.0001),speed);
                        float toCore=(r.z-depth+.026)/max(.0001,-chairD.z);
                        advance=max(advance,min(toCore,min(travel.x,travel.y)));
                      }else if(r.z<.033-depth){
                        advance=max(advance,(.033-depth-r.z)/max(.0001,chairD.z));
                      }
                      advance=min(advance,span);
                      t+=advance;
                      r+=chairD*advance;
                    }
                    float sweep=second?max(r.y-.046,0.):clamp(r.y-.002,0.,.163);
                    // A 126 mm flat centre insert between the two wings.
                    // Do not fold the lumbar support to a sharp central V.
                    float lip=.311*max(.0,.147-abs(r.x));
                    float margin=r.z>.0?(second?lip:min(.026,lip)):.033;
                    boxCore.xz=max(vec2(.001),size.xz-radius-
                      vec2(second?.266:.579,.119)*sweep-vec2(0.,margin));
                    // Compensate for grazing the curved shoulder without
                    // increasing the existing five iterations. The largest
                    // component bounds the support radius from below.
                    if(sideHit){
                      vec3 n=r-clamp(r,-boxCore,boxCore);
                      float reach=max(abs(n.x),max(abs(n.y),abs(n.z)));
                      if(sweep>0.&&sweep<.163)n.y+=.579*abs(n.x)+.119*abs(n.z);
                      bool cheek=r.z>0.&&lip>0.&&lip<.026;
                      if(cheek)n.x-=.311*sign(r.x)*abs(n.z);
                      float approach=max(-dot(n,chairD),max(.0001,.143*reach));
                      stepLength=.987*reach/approach;
                      // The incoming cheek is convex up to the insert.
                      // Stop there before the next tangent so a glancing
                      // ray cannot overshoot the opposite support.
                      if(cheek&&r.x*chairD.x<0.){
                        vec3 q=max(vec3(.0),abs(r)-boxCore);
                        float toPad=max(.0001,length(q)-radius);
                        stepLength=min(stepLength,abs(r.x)/(abs(chairD.x)*toPad));
                      }
                    }
                  }
`

// A softly rounded port in the carrier under the head cushion. A ray
// that passes both mouths can continue to the other seat or the rear
// screen. At an angle the inner reveal and its binding remain visible.
export const coupeCarrier=String.raw`
              if(rotTrim){
                vec3 bind=lotCode>=42.?vec3(.538,.331,.164):
                  lotCode>=21.?vec3(.387,.472,.531):vec3(.49,.244,.139);
                vec3 wool=lotCode>=42.?vec3(.172,.143,.126):
                  lotCode>=21.?vec3(.127,.158,.211):vec3(.162,.174,.172);
                vec3 back=vec3(.083,.094,.106);
                float h=r.y+size.y;
                float u=abs(r.x);
                float rise=second?max(r.y-.046,0.):clamp(r.y-.002,0.,.163);
                float rollOff=(second?.266:.579)*rise;
                float seam=u+rollOff-.137;
                if(rest)seam=abs(r.y+.002)-.026;
                float yoke=rest?1.:smoothstep(.392,.427,h+.124*u);
                float rib=abs(fract((h+.226*u)*18.+.5)-.5)/18.;
                float grain=1.-smoothstep(.001,.004+aa,rib);
                float flute=(1.-smoothstep(-.019,.004+aa,seam))*(1.-yoke);
                float waist=h+.242*u-(second?.248:.273);
                float cap=1.-smoothstep(-.004-aa,.003+aa,r.z+.018);
                float edge=1.-smoothstep(.001,.005+aa,abs(r.z+.017));
                float thread=1.-smoothstep(.001,.004+aa,abs(seam));
                vec3 nap=wool*(1.-flute*(.189*grain+.198*smoothstep(-.062,.001,seam)));
                vec3 leatherEdge=mix(wool*1.19,bind,second?.26:.72);
                vec3 facing=mix(nap,leatherEdge,smoothstep(-.002-aa,.011+aa,seam));
                facing=mix(facing,bind*.87,yoke);
                if(!rest){
                  vec3 n=paddingNormal;
                  if((second?r.y>.046:r.y>.002&&r.y<.165))n.y+=
                    (second?.266:.579)*abs(n.x)+.119*abs(n.z);
                  if(r.z>0.&&u<.147&&(second||.311*(.147-u)<.026))n.x-=.311*sign(r.x)*abs(n.z);
                  paddingNormal=normalize(n);
                  float flange=1.-smoothstep(.002,.009+aa,abs(u+.42*rise-.088));
                  float crest=1.-smoothstep(.001,.006+aa,abs(waist));
                  facing*=1.-.347*crest;
                  back+=vec3(.077,.083,.086)*(flange+.54*crest);
                  float rim=abs(seam-.018);
                  facing+=.149*bind*(1.-smoothstep(.001,.004+aa,rim));
                }
                upholstery=mix(facing,back,cap)+vec3(.196,.182,.139)*(edge+.67*thread);
                if(!rest&&!second&&abs(r.y-.103)<.046){
                  vec2 slot=vec2(max(0.,abs(u-.062)-.021),r.y-.103+.207*(u-.062));
                  float aperture=length(slot)-.016;
                  if(aperture<.011+aa&&abs(chairD.z)>.01){
                    vec2 outP=r.xy+chairD.xy*(sign(chairD.z)*.057-r.z)/chairD.z;
                    float along=sign(r.x)*outP.x-.062;
                    float farLip=length(vec2(max(.0,abs(along)-.021),outP.y-.103+.207*along))-.016;
                    if(max(aperture,farLip)<-.0004)continue;
                    vec3 rim=vec3(.034,.043,.048)+.113*(1.-smoothstep(.001,.007+aa,abs(farLip)));
                    float metal=1.-smoothstep(.002,.005+aa,abs(aperture-.004));
                    upholstery=mix(upholstery,rim,1.-smoothstep(-aa,aa,aperture));
                    upholstery+=vec3(.31,.304,.27)*metal;
                  }
                }
              }
`

// Sight through the front side glass reveals the outboard guide and
// routed web, then a low load deck beneath the inclined rear screen.
// Keep these local to the coupe. The aft pair fold against that deck.
export const coupeStays=String.raw`
          if(rotTrim){
            for(int hand=0;hand<2;hand++){
              float s=hand==0?-1.:1.;
              float t=(s*.659-P.x+.285*(P.y-1.)*s)/(D.x-.285*D.y*s+.000001);
              if(t<=0.||t>=closest)continue;
              vec3 p=P+D*t;
              float z=p.z+.513+.411*(p.y-1.);
              float belt=max(abs(z)-.025,abs(p.y-.98)-.217);
              float catchY=p.y-1.163;
              vec2 outer=abs(vec2(z,catchY))-vec2(.041,.019);
              float guide=max(max(outer.x,outer.y),.7071*(outer.x+outer.y+.009));
              float tab=max(abs(z-.026)-.014,abs(p.y-.924)-.029);
              float cut=min(belt,min(guide,tab));
              if(cut>aa)continue;
              float thread=1.-smoothstep(.001,.004+aa,abs(abs(z)-.02));
              vec3 web=vec3(.071,.081,.085)+vec3(.115,.083,.052)*thread;
              float rim=1.-smoothstep(.002,.007+aa,abs(guide+.005));
              web+=vec3(.336,.354,.322)*rim;
              if(tab<.0)web=mix(web,vec3(.481,.388,.255),smoothstep(.003,.009,abs(z-.026)));
              cabin=mix(cabin,web*fill,1.-smoothstep(-aa,aa,cut));
              if(cut<.0)closest=t;
            }
            // Woven baggage blind with a pressed speaker ring on each
            // side. Its leading stiffener is slightly higher than the reel.
            float t=(.911-P.y+.026*(P.z+1.039))/(D.y-.026*D.z+.000001);
            if(t>0.&&t<closest){
              vec3 p=P+D*t;
              float end=max(max(abs(p.x)-.643,p.z+1.039),-1.816-p.z);
              if(end<aa){
                vec2 well=vec2(abs(p.x)-.414,(p.z+1.263)*.84);
                float radius=length(well);
                float rim=1.-smoothstep(.002,.006+aa,abs(radius-.142));
                float speaker=1.-smoothstep(.124,.134+aa,radius);
                float mesh=abs(fract(p.z*74.)-.5);
                float rib=(1.-smoothstep(.018,.12+aa*22.,mesh))*(1.-smoothstep(.004,.013,aa));
                float bar=1.-smoothstep(.003,.011+aa,abs(p.z+1.074));
                vec3 felt=vec3(.144,.138,.124)*(1.-.542*speaker)+.126*rim+.192*bar;
                felt+=vec3(.077,.084,.092)*speaker*rib;
                cabin=mix(cabin,felt*fill,1.-smoothstep(-aa,aa,end));
                if(end<.0)closest=t;
              }
            }
          }
`

// The status dial sits below the hood. No glowing cabin tablet.
export const coupeDash=String.raw`
              if(rotTrim){
                float slot=abs(v.y+.011)-.017;
                float lip=1.-smoothstep(.002,.006+aa,abs(v.z+.035));
                float cuts=abs(fract((v.x+.034)*43.)-.5)*.02326;
                vec3 panel=vec3(.092,.101,.112)+.111*lip;
                if(v.z<-.048){
                  panel*=.539+.457*smoothstep(.002,.006+aa,cuts);
                  panel+=.207*(1.-smoothstep(.001,.005+aa,abs(slot)));
                  float pin=length(v.xy-vec2(.081,.031));
                  panel+=phosphor*.47*(1.-smoothstep(.003,.006+aa,pin));
                }
                cabin=panel*fill;
              }else
`
