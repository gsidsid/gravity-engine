import { metal, formedTube } from '../../port/metalwork'
import { collector,diverter,cycloneSetback } from './airDust'
import { coldTrap,frostReturn } from './airMelt'
import { manifold,saddle } from './airRange'
import { type Yard, nickel, iron, steel, seal, ochre, paper, sides } from './yard'

// All the equipment is on the immobile side of the ramp. The 3.5 m
// headroom plate allows for a moving vehicle cresting the upper floor.
function marker(b:Yard,x:number,y:number,z:number,w:number,h:number){
  const {box,sign,mid}=b
  box(b.frame,x,y,z-.264,w+.151,h+.112,.362,.038)
  box(b.paint,x,y,z-.103,w+.053,h-.037,.153,.016)
  if(!mid)return
  sign('P',x,y,z,w,h,paper,b.paint,true)
  box(iron,x,y-h*.5-.42,z-.292,w-.095,.719,.481,.041)
  sign('3.5 M',x,y-h*.5-.398,z-.048,w-.215,.57,b.light,iron,true)
}

// Tall anchor cheeks pick up the ends of the gate girder. The cavity
// between each pair holds a perforated retainer and a concrete downstand.
function abutment(b:Yard,a:number,d:number){
  const {t,box,v,mid,fine}=b
  const width=d-a,x=(a+d)*.5
  const n=b.family===99?1:b.family===100?2:3
  const step=(width-.914)/n
  box(b.skin,x,7.606,v-1.318,width+.063,1.741,2.454)
  box(b.earth,x,4.461,v-1.732,width-.194,.727,1.858)
  box(b.frame,x,1.652,v-1.898,width-.839,1.683,1.376)
  for(let j=0;j<=n;j++){
    const q=x+step*(j-n*.5)
    box(b.stone,q,3.68,v-1.462,.919,7.325,2.247)
    saddle(b,q,j,n)
    if(!mid)continue
    box(b.frame,q,4.504,v-.399,.78,1.522,.341,.052)
    for(const h of [4.133,4.919]){
      t.pipe(steel,[q,h,v-.308],[q,h,v-.159],.267,fine?16:8)
      if(!fine)continue
      t.pipe(seal,[q,h,v-.204],[q,h,v-.127],.212,14)
      t.pipe(nickel,[q,h,v-.144],[q,h,v-.069],.09,6)
      for(const s of sides)
        box(iron,q+s*.261,h+.241,v-.231,.072,.08,.047,.012)
    }
    if(fine)for(const hand of sides){
      const u=q+hand*.298
      t.pipe(iron,[u,2.609,v-.381],[u,2.609,v-.323],.043,8)
      t.pipe(iron,[u,3.284,v-.382],[u,3.284,v-.329],.043,8)
    }
  }
  // A deep service slot under the sheltered walkway. A galvanized
  // integral channel empties into the drain at the left-most footing.
  for(let i=0;i<n;i++){
    const q=x+step*(i-(n-1)*.5)
    box(b.earth,q,5.787,v-1.924,step-1.03,1.948,1.332)
    manifold(b,q,step,i===n-1)
    if(!mid)continue
    box(b.frame,q,6.643,v-.964,step-1.174,.342,1.526)
    box(b.light,q,6.483,v-.647,step-1.688,.084,.194)
  }
  // Slip bearings are exposed above the recess, with a real reveal
  // between the vertical load spreader and the illuminated face.
  const p=d-step*.5-.451
  box(b.skin,p,5.944,v-1.048,3.633,3.526,1.669)
  marker(b,p,6.294,v-.116,3.071,2.321)
  if(!fine)return
  formedTube(t,steel,[[a+.413,6.153,v-.417],[a+.913,6.167,v-.579],
    [a+.972,1.031,v-.564],[a+.94,.687,v-1.712]],.096,.217,9)
  for(const h of [1.788,3.087,5.673])
    box(iron,a+.901,h,v-.614,.36,.119,.338,.021)
}

// The frost room has a common hot plenum with a separate return for each
// cartridge. Hinged insulated doors protect the local thaw pump and drain.
function melt(b:Yard,a:number,d:number){
  const {box,v,t,mid,fine}=b
  const x=(a+d)*.5,w=d-a
  const n=b.family===99?2:b.family===100?3:4
  const spacing=(w-.684)/n
  box(b.frame,x,4.221,v-1.833,w-.127,8.216,1.842,.113)
  box(b.paint,x,7.871,v-1.348,w+.117,1.016,2.336,.067)
  for(let i=0;i<n;i++){
    const u=x+(i-(n-1)*.5)*spacing,l=spacing-.176
    box(b.skin,u,3.914,v-1.289,l,6.751,1.573,.148)
    coldTrap(b,u,l,i,i===n-1)
    if(mid&&i!==n-1)frostReturn(b,u,l-.794,i)
  }
  marker(b,x+(n-1)*.5*spacing,5.851,v-.229,Math.min(3.01,spacing-.526),2.154)
  if(!mid)return
  const face=v-.774
  box(b.frame,x,.338,face,w-.317,.557,1.097,.037)
  box(iron,x,.186,v-.159,w-.741,.196,.285,.032)
  box(b.light,x,.558,v-.232,w-.926,.061,.147)
  t.pipe(iron,[a+.382,7.412,v-.552],[d-.354,7.412,v-.552],.204,10)
  if(!fine)return
  for(let i=0;i<n;i++){
    const q=x+spacing*(i-(n-1)*.5)
    t.pipe(nickel,[q-.189,7.412,v-.552],[q+.192,7.412,v-.552],.249,12)
    box(b.light,q,3.213,v-.503,spacing-.859,.067,.111)
    for(let j=0;j<8;j++)box(steel,q+spacing*(j-3.5)*.114,.192,v-.057,.079,.133,.087)
  }
}

// Dust collection at the tyre wash. A tangential intake feeds each
// cyclone, which discharges into the sealed bin under its own gate valve.
// The catwalk bends around the return duct instead of covering the ramp.
function dust(b:Yard,a:number,d:number){
  const {box,t,v,fine,mid,paint}=b
  const rust=metal.grit(0x8e5637)
  const w=d-a,span=w-3.769
  const n=b.family===99?1:b.family===100?2:4
  const step=span/n,cz=v-cycloneSetback
  box(iron,a+span*.5,7.674,v-1.786,span+.326,1.342,1.673,.083)
  box(b.earth,d-1.701,4.25,v-1.412,3.372,8.452,2.341,.197)
  box(b.frame,d-1.725,6.449,v-.317,3.022,2.744,.267)
  marker(b,d-1.734,6.134,v-.113,2.804,2.106)
  for(let i=0;i<n;i++){
    const x=a+step*(i+.5)
    collector(b,x,step,i)
    t.pipe(b.frame,[x,2.279,cz],[x,4.164,cz],.293,mid?11:6,.676)
    t.pipe(paint,[x,4.109,cz],[x,6.771,cz],.694,fine?18:9)
    t.pipe(steel,[x,6.723,cz],[x,7.323,cz],.534,fine?14:8)
    if(!mid)continue
    for(const h of [4.334,6.502])
      t.pipe(iron,[x,h,cz],[x,h+.169,cz],.738,fine?18:9)
    box(rust,x+.562,6.192,cz-.574,.638,.594,1.361,.071)
    box(seal,x,2.65,cz,1.139,.299,.918,.053)
    if(!fine)continue
    formedTube(t,steel,[[x,2.672,cz-.168],[x-.896,2.672,cz-.127],
      [x-.963,3.712,cz-.124],[x-.944,3.744,cz-.917]],.052,.161,9)
  }
  if(!mid)return
  const l=a+.278,r=d-3.291
  // Keep a continuous 650 mm service strip between the rail toes and
  // the widest collar. The discharge stays over its original hopper.
  box(b.frame,(l+r)*.5,3.156,v-.604,r-l,.246,.94)
  box(ochre,(l+r)*.5,3.081,v-.142,r-l-.116,.119,.104)
  box(iron,(l+r)*.5,3.321,v-.171,r-l-.027,.147,.073)
  box(iron,(l+r)*.5,3.319,v-.987,r-l-.186,.126,.069)
  const m=n*2+1
  for(let j=0;j<=m;j++){
    const x=l+.118+(r-l-.236)*j/m
    box(iron,x,3.775,v-.169,.088,1.218,.085)
    if(!fine)continue
    t.beam(steel,[x,2.897,v-2.533],[x,3.087,v-.298],.128,.093)
    box(nickel,x,3.428,v-.127,.125,.092,.067)
  }
  const out=v-.166,back=v-.967,top=4.36,low=3.829
  t.pipe(steel,[l,top,out],[r,top,out],.037,8)
  t.pipe(b.frame,[l,low,out],[r,low,out],.03,7)
  // The rear hand rail returns to the steel ring of each machine,
  // bridging the actual open gaps between the cones. Lower bar continuous.
  t.pipe(iron,[l+.091,low,back],[r-.063,low,back],.029,7)
  for(let i=0;i<=n;i++){
    const x=a+i*step
    const from=i===0?l+.083:x-step*.5+.146,to=i===n?r-.041:x+step*.5-.146
    t.pipe(b.frame,[from,top,back],[to,top,back],.035,7)
    box(iron,i===0?l+.117:i===n?r-.098:x,3.793,v-.971,.081,1.176,.079)
  }
  // Removable crossbar across the exposed end, pinned to the first post.
  for(const y of [top,low])
    t.pipe(iron,[l+.117,y,back+.009],[l+.117,y,out-.011],.0245,7)
  if(fine){
    t.pipe(steel,[l+.117,4.245,back],[l+.117,4.395,back],.051,8)
    box(b.frame,l+.121,4.302,out,.134,.123,.099)
  }
  diverter(b,d-1.831)
}

export function intake(b:Yard,edge:number){
  const {v,u}=b
  const a=-u+.584,d=edge-.396
  b.slab(b.stone,-u+.387,edge,-v+.316,v-2.441,0,8.811)
  b.box(b.earth,(d+a)*.5,.194,v-1.439,d-a+.243,.384,2.428)
  if(b.ice)melt(b,a,d)
  else if(b.dry)dust(b,a,d)
  else abutment(b,a,d)
}
