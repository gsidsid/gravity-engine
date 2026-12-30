import { namiRails, namiWeb, namiShelf, webFoot, webX, webLean } from './namiPlan.ts'

// Nami's cloth and frame have matching dimensions through both side
// glasses and the Alpine winding sash. Work in the same sheared chair
// coordinates as roadGlass, on the near ray only. No map or extra pass.
export const namiForm=String.raw`
              bool bucket=senTrim&&!rest;
              if(senTrim){
                // The neck support stands free of the shoulder on two
                // stainless posts. The rear pair tuck into the hatch.
                if(rest){
                  centre.y=seatRise+(second ? .053 : chair==0 ? .101 : .065);
                  centre.z=.006;
                  size=second ? vec3(.146,.054,.061) :
                    chair==0 ? vec3(.133,.066,.071) : vec3(.127,.061,.063);
                }else if(second){
                  // Split at x=121 mm, leaving 6 mm between leaves.
                  centre.x=.0605-.0305*sign(x);
                  size.xz=vec2(.3035-.0605*sign(x),.087);
                }else size.xz=vec2(.211,.117);
              }
`

// Keep the padded insert continuous across the backrest. The flanks
// wrap forward below the shoulder. Pinch the rear wall less than the
// forward bolster to carry the thin pressed magnesium back shell.
export const namiBolster=String.raw`
                  if(bucket){
                    // The lengthened lumbar section remains full-width.
                    // Begin the return at a fixed depth below the crown.
                    float neck=r.y-size.y+(second?.2015:.2405);
                    vec2 rollOff=max(vec2(0.),vec2(neck)-vec2(.096,.028));
                    if(second){
                      boxCore.xz=size.xz-radius-vec2(.081,.091)*rollOff;
                      boxCore.z-=.009;
                    }else{
                      // A continuous, shallow return behind the bolster.
                      // Splitting at the depth origin tears the silhouette
                      // of the nearer front chair on a raking approach.
                      float cup=max(.0,.142-abs(r.x));
                      boxCore.xz=max(vec2(.001),size.xz-radius-
                        vec2(.348,.203)*rollOff-vec2(0.,.025+.102*cup));
                      if(abs(chairD.x)>.44){
                        vec3 rise=r-clamp(r,-boxCore,boxCore);
                        float reach=length(rise);
                        if(neck>.096)rise.y+=.348*abs(rise.x);
                        if(neck>.028&&boxCore.z>.001)rise.y+=.203*abs(rise.z);
                        if(cup>0.&&boxCore.z>.001)rise.x-=.102*sign(r.x)*abs(rise.z);
                        float approach=max(.00001,max(.145*reach,-dot(rise,chairD)));
                        stepLength=.966*reach/approach;
                      }
                    }
                  }
`

// Shift the highlight onto the actual shoulder and the return around
// the centre panel rather than carrying a cylinder through the crown.
export const namiCover=String.raw`
              if(senTrim){
                if(bucket){
                  vec3 n=paddingNormal;
                  float neck=r.y-size.y+(second?.2015:.2405);
                  if(neck>.096)n.y+=(second ? .081 : .348)*abs(n.x);
                  float relief=.045-.203*max(.0,neck-.028)-.102*max(.0,.142-abs(r.x));
                  if(neck>.028&&(second||relief>.001))n.y+=(second ? .091 : .203)*abs(n.z);
                  if(!second&&abs(r.x)<.142&&relief>.001)n.x-=.102*sign(r.x)*abs(n.z);
                  paddingNormal=normalize(n);
                }
                // Cocoa waxed hide over a charcoal tub, oatmeal and
                // blue-grey wool in cold service, oiled oxhide with
                // darker binding around the outer shoulder in the dust.
                vec3 leatherEdge=lotCode>=42.?vec3(.456,.253,.151):
                  lotCode>=21.?vec3(.368,.399,.402):vec3(.423,.284,.189);
                vec3 wool=lotCode>=42.?vec3(.309,.275,.217):
                  lotCode>=21.?vec3(.204,.268,.313):vec3(.192,.249,.235);
                vec3 shell=vec3(.086,.092,.101);
                float y=r.y+size.y;
                float end=abs(r.x)-size.x*.673+(rest?.174:.403)*max(.0,r.y-size.y+.132);
                // A wrapped headrest. Continue the textile over its
                // leading edge and pick up only the narrow rear welt.
                float bound=rest ? abs(r.y)-size.y*.81 : end;
                float cover=max(bound,-r.z+(rest?.019:.016));
                float panel=1.-smoothstep(-.014-aa,.013+aa,cover);
                float band=abs(r.z-(rest?-.027:-.019)+.028*max(.0,r.y));
                float lip=1.-smoothstep(-.003-aa,.005+aa,r.z+(rest?.027:.019));
                float edgeLine=1.-smoothstep(.001,.006+aa,band);
                float rollStitch=1.-smoothstep(.001,.005+aa,abs(cover-.004));
                vec3 facing=mix(leatherEdge,rest ? mix(wool,leatherEdge,.47) : wool,panel);
                if(rest){
                  // The welt is stitched down to the lower front edge
                  // on each pad. The spring-return rear squab is lower.
                  float seam=abs(r.y+.033-.148*abs(r.x));
                  float edge=1.-smoothstep(.001,.006+aa,seam);
                  facing*=1.-.183*edge;
                  facing+=vec3(.117,.098,.071)*(1.-smoothstep(.001,.005+aa,abs(seam-.008)));
                }else if(second){
                  // The two inserts follow the headrests on an unequal
                  // pair of leaves. Bind the top with the same cut of
                  // hide as the front shoulder, retaining the fold.
                  float offset=abs(r.x+centre.x);
                  float binding=abs(r.x)-size.x+.055;
                  float yoke=r.y-size.y+.109+.164*offset;
                  float rib=abs(fract((r.y+.358*offset)*15.+.5)-.5);
                  float pinch=1.-smoothstep(.018,.103+aa*9.,rib);
                  float welt=max(binding,yoke);
                  rollStitch=1.-smoothstep(.002,.006+aa,abs(welt+.006));
                  facing=mix(wool*(1.-.17*pinch),leatherEdge,smoothstep(-.014-aa,.009+aa,welt));
                  facing*=1.-.31*(1.-smoothstep(.001,.006+aa,abs(yoke)));
                }else{
                  float rib=abs(fract((r.y+.358*abs(r.x))*15.+.5)-.5);
                  float pinch=1.-smoothstep(.018,.103+aa*9.,rib);
                  facing*=1.-panel*(.17*pinch+.142*smoothstep(-.059,.001,cover));
                  // Sew the yoke down over each outer bolster. The
                  // weave turns up toward the shoulder, while the low
                  // carrier and side bolster meet in a welt over foam.
                  float yoke=r.y-size.y+.132+abs(r.x)*.182+.461*r.z;
                  float ridge=1.-smoothstep(.001,.005+aa,abs(yoke));
                  float toe=r.y-size.y+.305-.55*r.z;
                  float lower=1.-smoothstep(-.006-aa,.005+aa,toe);
                  facing=mix(facing,leatherEdge*.892,smoothstep(.0,.021+aa,yoke));
                  facing=mix(facing,vec3(.17,.146,.128),lower*(1.-panel));
                  facing*=1.-.347*ridge;
                  facing+=vec3(.122,.097,.073)*(1.-smoothstep(.002,.006+aa,abs(toe-.008)));
                  // A folded map pocket and a satin grip on the rear
                  // carrier. A spring catch sits at the seat hinge.
                  float seamY=r.y+.012-.142*abs(r.x);
                  float pocket=max(max(abs(r.x)-.147,seamY),-.197-r.y);
                  float edgeBack=1.-smoothstep(.001,.008+aa,abs(pocket));
                  float grip=abs(length(vec2(max(0.,abs(r.x)-.079),r.y-size.y+.104))-.017);
                  shell+=.067*(1.-smoothstep(-aa,aa,pocket))+.076*edgeBack;
                  shell+=vec3(.138,.122,.108)*(1.-smoothstep(.001,.006+aa,grip));
                  if(r.x*sign(x)>.159){
                    float tab=max(abs(r.z-.01)-.017,abs(r.y-size.y+.184-.179*r.z)-.007);
                    float loop=1.-smoothstep(-aa,aa,tab);
                    facing=mix(facing,vec3(.512,.463,.347),loop);
                  }
                }
                upholstery=mix(facing,shell,lip);
                upholstery+=vec3(.142,.127,.104)*(edgeLine+.543*rollStitch);
                upholstery*=.787+.213*smoothstep(.005,.121,y);
              }
`

// Follow an unloaded retracting belt on each B and C post. Each pair
// of reels occupies one plane just inboard of the door. The roller
// plate, turned web and loose tongue stay within that plane, so even
// oblique rays cannot pick up the anchor over the nearer seat.
const front=namiWeb(true),rear=namiWeb(false)
export const namiGuides=String.raw`
          if(senTrim){
            for(int sideIndex=0;sideIndex<2;sideIndex++){
              float side=sideIndex==0?1.:-1.;
              float den=side*D.x-(${webLean})*D.y;
              if(abs(den)<.009)continue;
              float t=(${webX}+(${webLean})*(P.y-${webFoot})-side*P.x)/den;
              if(t<=.0||t>=closest)continue;
              vec2 yz=P.yz+D.yz*t;
              bool front=yz.y>-.62;
              float span=front?${front.span}:${rear.span};
              float y=yz.x-${webFoot},h=y/span;
              if(h<-.05||y>span+.047)continue;
              float z=yz.y-(front?mix(${front.low.toFixed(6)},${front.high.toFixed(6)},h):
                mix(${rear.low.toFixed(6)},${rear.high.toFixed(6)},h));
              if(abs(z)>.094)continue;
              float belt=max(abs(z)-.0235,y-span);
              float stop=span*(front ? .508 : .357);
              float buckle=max(abs(y-stop)-.027,abs(z-.006)-.031);
              float tongue=max(abs(y-stop)-.012,abs(z-.045)-.017);
              float guide=max(abs(y-span)-.034,abs(z+.019)-.054);
              guide=max(guide,.7071*(abs(y-span)+abs(z+.019)-.075));
              float cut=min(min(belt,buckle),min(guide,tongue));
              if(cut>=aa)continue;
              float binding=1.-smoothstep(.001,.004+aa,abs(abs(z)-.018));
              vec3 web=vec3(.084,.087,.089)+binding*vec3(.059,.054,.043);
              if(guide<.0){
                web=vec3(.109,.118,.124);
                float circular=length(vec2(y-span,z+.045));
                web+=.347*(1.-smoothstep(.009,.014+aa,circular));
                web+=.187*(1.-smoothstep(.004,.011+aa,max(abs(y-span+.014),abs(z)-.021)));
              }else if(buckle<.0||tongue<.0){
                web=vec3(.337,.336,.301);
                float hole=length(vec2(y-stop,z-.049));
                web-=.375*(1.-smoothstep(.006,.009+aa,hole));
                if(abs(z)<.022)web*=abs(y-stop)<.018?.214:.561;
              }
              cabin=mix(cabin,web*fill,1.-smoothstep(-aa,aa,cut));
              if(cut<.0)closest=t;
            }
            // The parcel screen clicks into two ledges behind the rear
            // seats, just below the sill of the hinged screen.
            if(D.y<-.002){
              float t=(${namiShelf}-P.y)*inv.y;
              vec2 at=P.xz+D.xz*t;
              if(t>.0&&t<closest&&abs(at.x)<.69&&abs(at.y+1.49)<.361){
                float bead=abs(abs(at.y+1.49)-.348);
                float handle=max(abs(at.x)-.091,abs(at.y+1.766)-.024);
                vec3 shelf=vec3(.106,.109,.111)+.071*(1.-smoothstep(.002,.011+aa,bead));
                cabin=fill*(shelf+.149*(1.-smoothstep(-aa,aa,handle)));
                closest=t;
              }
            }
          }
`

// A steering wheel is nearly edge-on from the pavement. At a low
// incidence the common flat hoop has no area. Test the near and far
// edges of the swept rim against the actual column tilt.
export const namiHoop=String.raw`
            if(senTrim&&abs(den)<.314){
              vec2 a=delta.xy/vec2(.165,.137),b=D.xy/vec2(.165,.137);
              float l=max(.00001,dot(b,b)),k=-dot(a,b)/l;
              vec2 m=a+k*b;
              float d=(1.-dot(m,m))/l;
              if(d>0.){
                for(int grip=0;grip<2;grip++){
                  float t=k+(grip==0?-1.:1.)*sqrt(d);
                  if(t<=.0||t>=closest)continue;
                  vec3 u=delta+D*t;
                  if(u.y<-.119)continue;
                  float turn=abs(u.z-.313*u.y);
                  if(turn>.017+aa)continue;
                  vec3 rubber=vec3(.067,.078,.086)+.063*smoothstep(.007,.018,turn);
                  if(abs(u.y-.028)<.015)rubber+=vec3(.192,.098,.047);
                  cabin=mix(cabin,rubber*fill,1.-smoothstep(.014-aa,.017+aa,turn));
                  if(turn<.017)closest=t;
                }
              }
            }
`

// The little range instrument carries a narrow state-of-charge arc,
// a reserve point and four discrete cells. The face still takes
// ambient light with the ignition off.
export const namiMeter=String.raw`
              if(senTrim){
                if(v.z<-.046){
                  vec2 g=v.xy-vec2(-.073,0.);
                  float sweep=1.-smoothstep(.0015,.005+aa,abs(length(g)-.044));
                  float charge=smoothstep(-.033,-.028+aa,g.y)*
                    (1.-smoothstep(.026,.031+aa,g.x));
                  float pin=1.-smoothstep(.003,.008+aa,length(g+vec2(.031,.031)));
                  float mask=max(abs(v.x-.059)-.055,abs(v.y-.009)-.012);
                  float cell=abs(fract((v.x-.004)/.0275)-.5);
                  float cells=(1.-smoothstep(.315,.431+aa*8.,cell))*(1.-smoothstep(-aa,aa,mask));
                  float level=1.-smoothstep(.084,.088+aa,v.x);
                  float power=motorLights.x>2.5?0.:.41+.31*roadDay;
                  cabin+=power*face*(phosphor*(.86*charge*sweep+.534*level*cells)+vec3(.52,.223,.076)*pin);
                  cabin+=fill*(.043*sweep+.051*cells);
                }
              }else
`

// The Alpine driver's sash only rises through the lower part of the
// opening. Show the same physical seat across its upper edge. The 319
// tag guarantees that the near film was submitted. The full door has
// one pane and the moving edge ends directly against the A-pillar.
function atHeight(index:number){
  const [z,y,,end,h]=namiRails[index]
  return z+'+('+((end-z)/(h-y)).toFixed(6)+')*(P.y-'+y+')'
}
export const namiSash=String.raw`
            if(cabinID==11&&lotCode<21.&&flank&&P.x<0.&&D.x>.0&&abs(fitted.x-319.)<.25){
              float post=${atHeight(3)};
              float latch=${atHeight(4)};
              if(P.z>post&&P.z<latch)discard;
            }
`
