// Snippets enter the existing opaque road-window pass, in the same cab
// frame as the seat and buck. Only an open aperture onto working plant
// sees the outside structures. The rearward machinery is
// an opaque fallback only. A paired near pane sees the actual assembly.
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
              if(plantWindow&&share>.0)closest=t;
            }
          }
`

// The operational cabs share an inset laminate. Enter and leave on the
// actual pane chords (36 mm down the normal from the painted outer roll).
// Parcel and H82 have their own curved, backed leaves. Their opposite
// aperture deliberately never inherits a pre-punched line of sight.
export const haulDistance = String.raw`
          bool plantWindow=single&&!enclosed;
          if(plantWindow){
            float climb=sash.w/spanY;
            float glassX=width-.036*sqrt(1.+climb*climb);
            vec2 xDepth=(glassX-vec2(P.x,-P.x))/max(xDen,vec2(.0001));
            vec2 zDepth=((here-P.z)*vec2(-1.,1.)-.036*sqrt(1.+rake*rake))/max(zDen,vec2(.0001));
            // Ignore the emitting chord itself, including the co-planar
            // half of a split windscreen. The header caps vertical rays.
            tx=min(xDen.x>.0001&&xDepth.x>.005?xDepth.x:1.e5,xDen.y>.0001&&xDepth.y>.005?xDepth.y:1.e5);
            tz=min(zDen.x>.0001&&zDepth.x>.005?zDepth.x:1.e5,zDen.y>.0001&&zDepth.y>.005?zDepth.y:1.e5);
          }
`

// Bilinear opening below the shorter steel header, using the same trim
// widths and offsets as heavy/cab.glazed. The work light is asymmetric
// on the reefer and the rear of its cab is a solid insulated bulkhead.
export const haulOpening = String.raw`
            if(plantWindow){
              bool wind=!side&&hit.z>(ends.x+ends.y)*.5;
              float slope=side?sash.w/spanY:wind?-rake.y:rake.x;
              float chord=sqrt(1.+slope*slope);
              float level=(hit.y-sash.x+.036*slope/chord)/spanY;
              vec2 foot=side?ends.xy:vec2(-1.,1.)*sash.z;
              vec2 lintel=side?ends.zw:vec2(-1.,1.)*(sash.z-sash.w);
              vec2 leaf=mix(foot,lintel,level)+vec2(1.,-1.)*returnWidth;
              float widthU=lintel.y-lintel.x-2.*returnWidth;
              float u=(crossbar-leaf.x)/max(.01,leaf.y-leaf.x);
              float joint=side?.367:wind?(job==5?.384:.5):1.;
              vec2 endsU=u<=joint||joint==1.?vec2(.0,joint):vec2(joint,1.);
              vec2 delta=abs(mix(vec2(lintel.x-foot.x),vec2(lintel.y-foot.y),endsU));
              float lean=min(delta.x,delta.y);
              float heightV=length(vec2(spanY*chord,lean));
              float inset=wind?.075:.059;
              float xGap=min(u-endsU.x,endsU.y-u)*widthU-inset;
              float yGap=min(level,1.-level)*heightV-inset;
              float corner=(wind?.047:.034)-.28*inset;
              cut=max(max(-xGap,-yGap),.707107*(corner-xGap-yGap));
              // Inner urethane bead. Keep its last two millimetres and
              // the unresolved edge under the opaque seal: interpolated
              // derivatives can drift across a rasterised far edge at
              // acute incidence, especially on narrow split lights.
              cut+=.0021+.47*min(.004,aa);
              if(job==5&&!side&&!wind)cut=1.;
            }
`

// Inside the high step, the driver pulls on a warm phenolic grab rail
// tied to the outer jamb. A folded, antiglare blade drops from two
// clips on the front header. Trace each in truck metres, retaining
// whichever hit is in front of the seat and the instrument panel.
export const haulStays = String.raw`
          if(plantWindow&&aa<.032){
            float plane=ends.w-.091;
            float vT=(plane-P.z)*inv.z;
            if(vT>.0&&vT<closest){
              vec2 p=P.xy+vT*D.xy-vec2(drive.x,sash.y-.101);
              float hw=job==2?.332:.269;
              float a=abs(p.x);
              float blade=max(a-hw,abs(p.y)-.041);
              float clips=max(abs(a-hw*.73)-.023,abs(p.y-.068)-.057);
              if(min(blade,clips)<.0){
                float line=1.-smoothstep(.001,.004+aa,abs(p.y+.032));
                float stitch=1.-smoothstep(.002,.006+aa,abs(blade+.009));
                vec3 trim=vec3(.081,.092,.096)+.042*stitch+vec3(.158,.122,.068)*line;
                if(clips<.0)trim=vec3(.138,.149,.161)+.147*step(abs(p.y-.022),.004);
                cabin=trim*fill;
                closest=vT;
              }
            }
            // Straight cylindrical handhold, projected into the local
            // section of the raked jamb. Both sockets return into steel.
            float wing=job==2?1.:-1.;
            vec2 pitch=vec2(wing*sash.w/spanY,-rake.y);
            vec2 postOrigin=P.xz+pitch*(P.y-sash.x)-
              vec2(wing*(sash.z-.143),ends.y-(job==1?.178:job==2?.141:.193)-.147);
            vec2 projected=D.xz+pitch*D.y;
            float proj=1./max(.00001,dot(projected,projected));
            float pull=-dot(postOrigin,projected)*proj;
            float high=spanY-.19;
            if(pull>.0&&pull<closest+.025){
              vec2 n=postOrigin+pull*projected;
              float run=P.y+D.y*pull-sash.x;
              float clearance=min(run-.117,high-run);
              float rod=clearance<.024?.025:.017;
              float depth=rod*rod-dot(n,n);
              if(depth>.0&&clearance>.0){
                pull-=sqrt(depth*proj);
                if(pull>.0&&pull<closest){
                  n=normalize(postOrigin+pull*projected);
                  float glint=.12*pow(max(.0,n.x*.652+n.y*.758),8.);
                  vec3 paint=clearance<.037?vec3(.154,.172,.179):
                    job==5?vec3(.116,.182,.191):vec3(.283,.179,.069);
                  cabin=fill*(paint*(.73+.41*max(.0,n.y))+glint);
                  closest=pull;
                }
              }
            }
            vec2 bendAxis=vec2(wing*.832,-.554);
            float den=dot(projected,bendAxis);
            float t=abs(den)>.0001?-dot(postOrigin,bendAxis)/den:-1.;
            if(t>.0&&t<closest){
              float reachZ=dot(postOrigin+projected*t,vec2(wing*.554,.832));
              float stem=P.y+D.y*t-sash.x;
              float socket=min(abs(stem-.133),abs(stem-high+.016));
              float edge=max(abs(reachZ-.11)-.115,socket-.019);
              if(edge<.0){
                cabin=fill*(vec3(.113,.125,.131)+.146*step(.015,socket));
                closest=t;
              }
            }
          }
`

// Braked swing arm on the tug's right-hand dash. Shallow ribs, the
// cable grommet and retaining pins appear on the metal rear, only the
// operator side of the black gasket has an illuminated screen.
export const haulMeter = String.raw`
              if(plantWindow){
                if(v.z<-.048){
                  float powered=motorLights.x>2.5?.0:1.;
                  cabin*=1.-.52*face;
                  cabin+=phosphor*(.179+.37*row)*face*powered;
                  float key=length(v.xy-vec2(.061,.046));
                  cabin+=vec3(.451,.081,.026)*(1.-smoothstep(.009,.017+aa,key));
                }else{
                  vec2 lid=abs(v.xy)-size.xy;
                  float bevel=max(lid.x,lid.y);
                  float nail=length(lid+.013);
                  float spine=1.-smoothstep(.003,.008+aa,abs(abs(v.x)-.057));
                  float rib=1.-smoothstep(.001,.004+aa,abs(fract(v.x*56.+.5)-.5)/56.);
                  float vent=1.-smoothstep(.0,.011+aa,max(abs(v.y+.009)-.031,abs(v.x)-.043));
                  float plug=1.-smoothstep(.014,.02+aa,length(v.xy-vec2(-.025,-.073)));
                  float off=1.-smoothstep(.0,.006+aa,abs(bevel+.009));
                  vec3 base=vec3(.118,.133,.143)+.064*spine-.067*rib*vent-.041*off;
                  base=mix(base,vec3(.052,.06,.065),plug);
                  base+=.133*(1.-smoothstep(.003,.005+aa,nail));
                  if(v.z<.048)base*=.63;
                  if(workSeat){
                    // A split clamp and recessed break at the formed
                    // return of the monitor. The operator-facing display
                    // remains shaded from this side of the housing.
                    float w=v.z>.048?lid.x:v.z-.049;
                    float seam=max(w,lid.y);
                    float returnEdge=1.-smoothstep(.001,.006+aa,abs(seam+.004));
                    float saddle=1.-smoothstep(-aa,aa,max(abs(v.x+.022)-.041,
                      abs(v.y+size.y-.023)-.023));
                    float ear=1.-smoothstep(.004,.008+aa,abs(abs(v.x+.022)-.036));
                    base+=workGrade*(vec3(.112,.121,.114)*returnEdge+
                      saddle*(vec3(.086,.081,.067)+.11*ear));
                  }
                  cabin=base*fill;
                }
              }
`

// A one-piece suspension seat uses a waterproof side bolster folded
// around a separate fabric insert. The web parks through a metal guide
// just below the shoulder. Use the normal of the actual rounded pad,
// with no texture or separate ray for the return at the edge.
export const haulHarness = String.raw`
              if(workSeat){
                vec3 n=paddingNormal;
                float sky=max(0.,dot(n,vec3(-.348,.819,.455)));
                float grazingPad=1.-min(1.,abs(dot(n,D)));
                float coverWidth=rest?.115:.19-.038*smoothstep(.07,.178,r.y);
                float line=abs(r.x)-coverWidth;
                float face=smoothstep(.16,.77,abs(n.z));
                float field=(1.-smoothstep(-.01,.005+aa,line))*face;
                float stitch=1.-smoothstep(.001,.004+aa,abs(line+.005));
                float turn=1.-smoothstep(.001,.006+aa,abs(line-.009));
                float seam=1.-smoothstep(.001,.005+aa,abs(r.z-.021));
                vec3 edging=vec3(.084,.094,.102);
                vec3 pad=mix(edging,cloth,field);
                pad+=.061*face*stitch;
                pad*=1.-.41*face*turn-.42*seam;
                if(!rest){
                  // Pressed lumbar inserts and the clipped metal bezel.
                  float crossline=abs(r.y+.046)-.071;
                  float inset=1.-smoothstep(-.039,.01+aa,crossline);
                  float cord=abs(fract((r.y+.007)*31.25)-.5)*.032;
                  float groove=1.-smoothstep(.001,.004+aa,cord);
                  pad*=1.-.21*field*inset*groove;
                  if(r.z>.0){
                    float rise=size.y-.064;
                    vec2 d=r.xy-vec2(-.157,rise);
                    float web=d.x+.76*d.y;
                    float strap=1.-smoothstep(.019,.025+aa,abs(web)*.796);
                    float binding=1.-smoothstep(.001,.003+aa,abs(abs(web)-.022));
                    vec3 belt=vec3(.054,.061,.066)+.042*binding;
                    pad=mix(pad,belt,strap*(1.-smoothstep(.004,.013+aa,d.y)));
                    float slot=max(abs(d.x)-.041,abs(d.y)-.013);
                    float ferrule=1.-smoothstep(-.006,.002+aa,abs(slot)-.004);
                    pad=mix(pad,vec3(.342,.304,.245),ferrule);
                  }else{
                    float flap=max(abs(r.x)-.151,abs(r.y+.074)-.073);
                    pad=mix(pad,edging,1.-smoothstep(-aa,aa,flap));
                  }
                }else{
                  // A dark turned-under lower seam where the restraint
                  // keys into the back. The rear cap is impact vinyl.
                  if(r.z<.0)pad=mix(pad,edging,.68);
                  pad*=.65+.35*smoothstep(-.051,.017,r.y);
                }
                float raking=sky*sky;
                vec3 coverLight=pad*(.517+1.044*sky)+.089*grazingPad*grazingPad+.132*raking*raking;
                upholstery=mix(upholstery,coverLight,workGrade);
              }
`

// On the long cabs the column is longer than the depth of the meter
// housing. Fit a shrouded pedestal from the back of the hub down into
// that housing. The front and back plugs share their face datums.
export const haulColumn = String.raw`
            if(workSeat){
              // Coordinates relative to the hub. The casing overlaps
              // its shaft by 9 mm at the short end of the travel.
              vec3 hub=vec3(.046,.039,stem*.5);
              vec3 o=delta-vec3(0.,-.023,stem*.5-.009);
              vec3 nearPlane=(-hub*dir-o)*inv;
              vec3 farPlane=(hub*dir-o)*inv;
              float shaft=max(nearPlane.x,max(nearPlane.y,nearPlane.z));
              if(shaft>.0&&shaft<min(closest,min(farPlane.x,min(farPlane.y,farPlane.z)))){
                vec3 cut=o+D*shaft;
                float cap=1.-smoothstep(.004,.011+aa,abs(abs(cut.z)-hub.z+.016));
                float fold=abs(fract(cut.z*54.+.5)-.5);
                float highlight=max(.0,1.-(hub.y-cut.y)*138.);
                vec3 rubber=vec3(.055,.069,.076)*(.79+.42*fold+.77*highlight);
                cabin=(rubber+vec3(.136,.139,.127)*cap)*fill;
                closest=shaft;
              }
            }
`

// An oval grip milled flat at the top and bottom. Roll a 34 mm grip
// off the strip centreline. The centre marker is an unpowered inlay.
export const haulWheel = String.raw`
                if(workSeat){
                  vec3 finish=vec3(.183,.188,.179);
                  if(rim<.0){
                    float roll=clamp(rimShape/.017,-1.,1.);
                    float edge=max(0.,1.-roll*roll);
                    float sun=smoothstep(-.126,.115,r.y);
                    float grain=1.-smoothstep(.002,.005+aa,abs(k.x-.098));
                    finish=vec3(.061,.071,.073)*(.82+.69*edge+.51*sun-.46*grain);
                    finish+=.099*edge*edge*sun;
                    float mark=(1.-smoothstep(.009,.013+aa,k.x))*step(.078,r.y);
                    finish+=vec3(.29,.167,.039)*mark;
                  }
                  if(hub<0.){
                    float edge=1.-smoothstep(.002,.006+aa,abs(hub+.009));
                    finish=vec3(.069,.083,.088)+.078*edge;
                  }
                  wheel=mix(wheel,finish,workGrade);
                }
`

// The squab above the isolation rails was a single face viewed edge-on
// from the side window. Clip the return by the same four corner planes
// as that face. The narrower carrier bears from the cab floor up through
// the shoe. Only rays below the crown can see these two extrusions.
export const haulCradle = String.raw`
          if(workSeat&&min(P.y,P.y+D.y*closest)<seatBottom+.0496){
            vec3 o=P-vec3(drive.x,seatBottom,drive.y+.081);
            for(int layer=0;layer<2;layer++){
              bool pad=layer==0;
              vec2 size=pad?vec2(.257,.227):vec2(.209,.189);
              float lo=pad?-.055:floorY-seatBottom;
              float hi=pad?.0495:-.052;
              vec3 a=(vec3(-size.x,lo,-size.y)-o)*inv;
              vec3 b=(vec3(size.x,hi,size.y)-o)*inv;
              vec3 entry=min(a,b),ex=max(a,b);
              float t=max(entry.x,max(entry.y,entry.z));
              float leave=min(closest,min(ex.x,min(ex.y,ex.z)));
              if(t<=.0||t>=leave)continue;
              vec3 v=o+t*D;
              float corner=size.x+size.y-(pad?.047:.022);
              float shortfall=abs(v.x)+abs(v.z)-corner;
              if(shortfall>.0){
                float speed=-dot(sign(v.xz),D.xz);
                if(speed<.0001)continue;
                t+=shortfall/speed;
                if(t>=leave)continue;
                v=o+t*D;
              }
              vec2 edge=size-abs(v.xz);
              float bevel=corner-abs(v.x)-abs(v.z);
              if(bevel<-.00001)continue;
              float run=min(min(edge.x,edge.y),.7071*bevel);
              float drop=hi-v.y;
              // Leave the cushion's sewn top to the existing face.
              // The two expressions for its depth round independently.
              if(pad&&D.y<-.018&&drop<.00005)continue;
              vec3 trim=vec3(.062,.074,.082);
              if(pad){
                // The original top passes first if visible. Match the
                // cloth on its turned edge, bind the underside in vinyl.
                float seam=1.-smoothstep(.001,.005+aa,abs(drop-.023));
                float rib=1.-smoothstep(.001,.004+aa,abs(drop-.071));
                float roll=1.-smoothstep(.0,.05,drop);
                trim=mix(trim,leather,.64*roll+.11);
                trim+=.092*roll-.031*seam+.035*rib;
                trim*=.67+.33*smoothstep(.0,.033,v.y-lo);
                if(v.y<lo+.0005)trim=vec3(.036,.042,.044);
              }else{
                // A sliding adjustment slot between downturned carriage
                // rails. The dark elastomer stack is seated below them.
                float groove=1.-smoothstep(.002,.007+aa,abs(drop-.027));
                float lip=1.-smoothstep(.006,.014+aa,abs(drop-.015));
                float boot=1.-smoothstep(.004,.011+aa,abs(fract(drop/.028)-.5)*.028);
                trim+=.103*lip-.037*groove;
                trim*=1.-.39*boot*smoothstep(.05,.08,drop);
                trim+=.051*smoothstep(.11,.13,drop);
                trim*=1.-.57*smoothstep(.0,.012,run);
              }
              cabin=trim*fill;
              closest=t;
            }
          }
`
