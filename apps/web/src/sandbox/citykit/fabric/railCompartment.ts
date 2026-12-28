// One ray in the fitted train's local frame. Use the physical doorway
// shoulders in dispatch/rollingStock.ts and preserve the cab's instruments.
// A repeated pair of seats is addressed by its nearest occupied pitch,
// so a view down the aisle does not march through thirteen rows.
export const railCompartment = String.raw`
          int fixture=0;
          vec3 localHit=vec3(0.),panelNormal=vec3(0.);
          float heading=1.;
          float laneIndex=0.;
          if(driving){
            for(int part=0;part<6;part++){
              float hand=part%2==0?-1.:1.;
              vec3 centre,halfSize;
              int item;
              // Raised instrument bridge, independent driver and observer
              // seats, and the suspended route repeater above the console.
              if(part==0){
                centre=vec3(0.,2.365,10.414); halfSize=vec3(1.896,.227,.526); item=1;
              }else if(part<3){
                centre=vec3(.914*hand,2.512,8.906); halfSize=vec3(.369,.556,.143); item=2;
              }else if(part<5){
                centre=vec3(.914*hand,3.118,8.902); halfSize=vec3(.228,.153,.116); item=3;
              }else{
                centre=vec3(0.,3.749,9.285); halfSize=vec3(.647,.126,.175); item=4;
              }
              vec3 along=(centre-origin)*invRay,reachBox=halfSize*abs(invRay);
              vec3 entry=along-reachBox,exitBox=along+reachBox;
              float hit=max(entry.x,max(entry.y,entry.z));
              if(hit>.0&&hit<depth&&hit<min(exitBox.x,min(exitBox.y,exitBox.z))){
                depth=hit;
                localHit=origin+hit*travel-centre;
                panelNormal=entry.x==hit?vec3(-advance.x,0.,0.):
                  entry.y==hit?vec3(0.,-advance.y,0.):vec3(0.,0.,-advance.z);
                fixture=item;
              }
            }
          }else if(plug){
            // Mirror the two bent 82 mm handrails of the cut-through
            // passage. Only the side of a tube can be seen through glass.
            // Split at the two mitres and bury the free ends in the trim.
            for(int part=0;part<10;part++){
              int k=part/2;
              float hand=part%2==0?-1.:1.;
              vec2 a=k==0?vec2(1.718,1.251):k==1?vec2(1.718,2.783):
                k==2?vec2(1.594,2.907):k==3?vec2(-1.406,2.907):vec2(-1.548,3.049);
              vec2 b=k==0?vec2(1.718,2.783):k==1?vec2(1.594,2.907):
                k==2?vec2(-1.406,2.907):k==3?vec2(-1.548,3.049):vec2(-1.548,3.804);
              float len=length(b-a);
              vec3 tube=vec3(((b-a)/len)*vec2(coachSide,1.),0.);
              vec3 offset=origin-vec3(a.x*coachSide,a.y,hand*.787);
              vec3 slope=travel-tube*dot(tube,travel);
              vec3 radial=offset-tube*dot(tube,offset);
              float invK=1./max(.000001,dot(slope,slope));
              float t=-dot(radial,slope)*invK;
              vec3 miss=radial+t*slope;
              float d=.041*.041-dot(miss,miss);
              if(d<0.)continue;
              t-=sqrt(d*invK);
              float dist=dot(tube,offset+t*travel);
              if(t>0.&&t<depth&&dist>-.018&&dist<len+.018){
                depth=t;
                fixture=5;
                panelNormal=(radial+t*slope)/.041;
                localHit=vec3(dist,len,float(k));
              }
            }
          }else{
            // Two opposing luggage ledges with gaps between the cases.
            // Use the low edge for an inset task light facing the seats.
            for(int part=0;part<4;part++){
              float hand=part%2==0?-1.:1.;
              bool baggage=part>1;
              if(baggage&&pixel>.071)continue;
              vec3 centre=baggage?vec3(1.822*hand,3.694,0.):vec3(1.82*hand,3.447,0.);
              vec3 halfSize=baggage?vec3(.289,.153,.421):vec3(.417,.095,5.575);
              vec3 along=(centre-origin)*invRay,spanBox=halfSize*abs(invRay);
              if(baggage){
                vec2 lower=along.xy-spanBox.xy;
                float enter=max(0.,max(lower.x,lower.y));
                float startZ=advance.z*(origin.z+enter*travel.z);
                float offset=hand*.503;
                float row=ceil((startZ-advance.z*offset-halfSize.z)/3.298);
                centre.z=offset+clamp(row,-1.,1.)*advance.z*3.298;
                along.z=(centre.z-origin.z)*invRay.z;
              }
              vec3 enter=along-spanBox,leave=along+spanBox;
              float t=max(enter.x,max(enter.y,enter.z));
              float last=min(leave.x,min(leave.y,leave.z));
              if(t<=0.||t>=min(depth,last))continue;
              vec3 hit=origin+t*travel-centre;
              vec3 n=enter.x==t?vec3(-advance.x,0.,0.):
                enter.y==t?vec3(0.,-advance.y,0.):vec3(0.,0.,-advance.z);
              if(baggage){
                float cut=abs(hit.z)+hit.y-.497;
                if(cut>0.){
                  n=vec3(0.,1.,sign(hit.z));
                  t+=cut/max(.0001,-dot(n,travel));
                  if(t>=min(last,depth))continue;
                  hit=origin+t*travel-centre;
                  n*=.70710678;
                }
              }
              fixture=baggage?10:6;
              panelNormal=n;
              localHit=hit;
              depth=t;
            }
            // Raked seat shells. A longitudinal shear flattens each
            // backrest into its own pitch grid. The pad and the shell
            // have independent outlines, with a clear centre and aisle.
            for(int lane=0;lane<4;lane++){
              float hand=lane<2?-1.:1.;
              float outside=float(lane%2);
              float x=hand*(1.048+.682*outside);
              float facing=hand;
              float rake=mix(.158,.127,polarLine);
              float enterX=(x-origin.x)*invRay.x-.316*abs(invRay.x);
              float leaveX=(x-origin.x)*invRay.x+.316*abs(invRay.x);
              float first=max(0.,enterX),last=min(depth,leaveX);
              if(first>last)continue;
              vec2 heights=origin.y+travel.y*vec2(first,last);
              float highest=max(heights.x,heights.y),lowest=min(heights.x,heights.y);
              if(lowest>2.816||highest<1.655)continue;
              // First back, head bolster, seat cushion and aisle arm.
              // The last two can be skipped for eye-height side views.
              for(int part=0;part<4;part++){
                bool upper=part<2;
                float cy=part==0?2.195:part==1?2.686:part==2?1.757:2.018;
                float ry=part==0?.423:part==1?.111:part==2?.099:.053;
                if(lowest>cy+ry||highest<cy-ry)continue;
                float rx=part==0?.308:part==1?.238+.016*polarLine:part==2?.306:.039;
                float rz=part==0?.089:part==1?.121+.011*polarLine:part==2?.294:.211;
                float z=part==0?0.:part==1?-.059:part==2?-.226:-.223;
                float sx=part==3?x-hand*.277:x;
                vec2 delta=(vec2(sx,cy)-origin.xy)*invRay.xy;
                vec2 halfSpan=vec2(rx,ry)*abs(invRay.xy);
                vec2 a=delta-halfSpan,b=delta+halfSpan;
                float begin=max(0.,max(a.x,a.y)),end=min(depth,min(b.x,b.y));
                if(begin>=end)continue;
                // Clip the entering cap against both shoulder mitres
                // before selecting a row. Otherwise the first corner can
                // erase a fully visible seat behind it down the aisle.
                float clip=part==0?.122:part==1?.059:part==2?.031:.018;
                vec2 side=origin.xy+travel.xy*begin-vec2(sx,cy);
                float corner=abs(side.x)+side.y-rx-ry+clip;
                if(corner>0.){
                  begin+=corner/max(.00001,-sign(side.x)*travel.x-travel.y);
                  if(begin>=end)continue;
                }
                float skew=upper?rake:0.;
                float vz=travel.z*facing-skew*travel.y;
                float sz=origin.z*facing-skew*(origin.y-2.06)-z;
                float sense=vz<0.?-1.:1.;
                float row=clamp(ceil(((sz+vz*begin)*sense-rz)/.8245),-6.,6.);
                float gap=sz-row*.8245*sense;
                float inv=1./max(.00001,abs(vz));
                float startSeat=(-gap*sense-rz)*inv;
                float t=max(begin,startSeat);
                end=min(end,(-gap*sense+rz)*inv);
                if(t>=end)continue;
                vec3 p=vec3(origin.xy+travel.xy*t-vec2(sx,cy),gap+vz*t);
                if(abs(p.x)+p.y>rx+ry-clip+.00008)continue;
                vec3 n=corner>0.&&t==begin?vec3(sign(side.x),1.,0.):
                  t==a.x?vec3(-advance.x,0.,0.):t==a.y?vec3(0.,-advance.y,0.):
                  vec3(0.,sense*skew,-sense*facing);
                // The underside tucks into the bracket. The exposed
                // forehead rolls back in two inclined planes instead of
                // ending in a wide rectangular cushion.
                if(part==1){
                  float dy=sign(p.y),dz=sign(p.z);
                  float crown=abs(p.z)+abs(p.y)-rz-ry+(p.y>.0?.064:.033);
                  if(crown>0.){
                    n=vec3(.0,dy-dz*skew,dz*facing);
                    t+=crown/max(.00001,-dot(n,travel));
                    if(t>=end)continue;
                    p=vec3(origin.xy+travel.xy*t-vec2(sx,cy),gap+vz*t);
                    if(abs(p.x)+p.y>rx+ry-clip+.00008)continue;
                  }
                }
                fixture=part==0?8:part==1?9:part==2?7:11;
                depth=t;
                panelNormal=normalize(n);
                localHit=p;
                heading=facing;
                laneIndex=outside;
              }
            }
            // Catch the inside edge of the specific casting we entered,
            // never the opening of the next bay at an oblique incidence.
            float jambT=(coachSide*2.326-origin.x)*invRay.x;
            vec3 inner=origin+travel*jambT;
            vec2 clear=vec2(inner.z-1.649*floor(q.x/1.649+.5),inner.y-2.965);
            vec2 lip=abs(clear)-vec2(.739,.743);
            float edge=max(lip.x,lip.y);
            edge=max(edge,lip.x+lip.y+(clear.y>0.?.123:.079));
            if(edge>0.&&jambT>0.&&jambT<depth){
              depth=jambT;
              fixture=12;
              localHit=vec3(clear,edge);
            }
          }
`
