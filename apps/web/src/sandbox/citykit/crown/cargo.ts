import { type Shop, casing, iron, charcoal, steel, cast, zinc, copper, caution, sides } from './shop'
import { hatch } from './service'
import { fan, flue, fins } from './machine'

type Bay = {x:number,z:number,l:number,d:number,y:number,s:number}

// A service store occupies the plinth under each exchange. The rolling
// door faces away from the deck. Keep both shutters off the lift side.
export function store(a:Shop,b:Bay,medical:boolean){
  const { x,z,l,d,y,s }=b
  const { block,near,cold,lod,hot }=a
  const m=cold?a.insulator:hot?a.seam:a.paint
  if(!lod){
    block(m,x,y*.5,z,l,y,d)
    block(a.band,x,y+(a.h-y)*.399,z,l*.83,(a.h-y)*.798,d*.757)
    return
  }
  const c=Math.min(.674,.147*d)
  casing(a,x,z,[[0,l-.293,d-.293,c-.086,iron],[.258,l,d,c,m],
    [y-.316,l,d,c,a.band],[y-.117,l+.198,d+.198,c+.058,zinc],
    [y,l-.036,d-.036,c-.01,cast]],cast)
  const f=z+s*d*.5
  const door=x-l*.174,wide=l*.391
  block(iron,door,y*.427,f,wide,y*.714,.165)
  block(a.seam,door,y*.416,f+s*.081,wide-.134,y*.63,.066)
  block(charcoal,x+l*.205,y*.513,f,l*.273,y*.297,.145)
  block(a.pane,x+l*.205,y*.513,f+s*.077,l*.246,y*.213,.067)
  if(near){
    for(const k of sides)block(zinc,door+k*(wide*.5-.028),y*.412,f+s*.084,.087,y*.65,.147)
    for(let i=0;i<6;i++)block(i===5?a.band:cast,door,y*(.173+i*.101),f+s*.117,wide-.279,.059,.042)
    for(const k of [-1,0,1])block(m,x+l*(.205+k*.067),y*.523,f+s*.101,.079,y*.267,.084)
    block(steel,x+l*.203,y*.694,f+s*.102,l*.314,.092,.422,.024)
    block(a.light,x+l*.206,y*.682,f+s*.287,l*.217,.057,.098)
    block(a.band,x-l*.5,y*.452,z,.142,y*.608,d*.671)
    for(let j=0;j<4;j++)block(iron,x-l*.5-.079,y*(.314+.118*j),z,.095,.086,d*.547)
  }
  if(s===-1)cooling(a,b,medical)
  else if(medical)exchange(a,b)
  else freight(a,b)
}

function parcel(a:Shop,x:number,z:number,y:number,l:number,d:number,h:number,medical:boolean) {
  const { block,near,hot,cold }=a
  const m=medical?a.insulator:hot?a.paint:cold?a.seam:cast
  const c=Math.min(l,d)*.091
  casing(a,x,z,[[y,l-.16,d-.16,c-.047,iron],[y+.129,l,d,c,m],
    [y+h-.143,l,d,c,medical?a.band:zinc],[y+h,l-.286,d-.286,c-.084,m]],m)
  for(const k of sides){
    block(iron,x+k*l*.278,y+h*.509,z,.116,h*.945,d+.085)
    block(steel,x+k*l*.278,y+h-.032,z,.134,.121,d-.127)
  }
  const f=z+d*.5
  block(a.seam,x,y+h*.483,f,l*.428,h*.537,.092)
  if(!near)return
  for(const k of sides){
    block(k===1?a.band:steel,x+l*.126*k,y+h*.484,f+.058,l*.053,h*.362,.061)
    block(iron,x+k*l*.5,y+h*.532,z,.064,h*.421,d*.687)
    for(let i=0;i<6;i++){
      block(m,x+k*(l*.5+.027),y+h*.548,z+d*(i-2.5)*.101,.058,h*.39,.048)
    }
  }
  if(medical){
    hatch(a,x,z,y+h,l*.418,d*.749,cold?a.band:a.seam,.126)
    block(a.light,x,y+h*.644,f+.071,l*.113,.047,.075)
  }else {
    const count=Math.max(4,Math.round(d/.377))
    for(let i=0;i<count;i++)block(i%4===0?iron:a.seam,x,y+h-.003,z+d*((i+.5)/count-.5)*.824,l*.468,.058,.087)
  }
}

// Refrigerated transfer pods occupy the clean side. Dry-climate stores
// have a separate grit trap. Polar pods share one heated insulated wall.
function exchange(a:Shop,b:Bay){
  const { x,z,l,d,y }=b
  const { cold,hot,block,near }=a
  const h=a.h-y
  const width=l*(cold?.833:hot?.391:.414),depth=d*(cold?.511:hot?.638:.59)
  const q=z+d*(hot?.107:cold?.149:.128)
  if(cold)parcel(a,x,q,y,width,depth,h*.851,true)
  else for(const k of sides)parcel(a,x+k*l*.229,q,y,width,depth,h*(k===-1?.832:.694),true)
  const v=z-d*.332
  const u=x+l*.284
  const n=hot?3:2
  const step=l*.514/n
  for(let j=0;j<n;j++){
    const U=x-l*.422+(j+.5)*step
    const r=Math.min(.83,step*.415)
    const rise=h*(hot?.617:cold?.457:.811)
    casing(a,U,v,[[y,step-.133,2.14,.221,iron],[y+.412,step-.133,2.14,.221,a.seam]],zinc)
    if(hot)flue(a,U,y+.412,v,r,rise,a.paint)
    else if(cold)hatch(a,U,v,y+.412,step-.356,1.73,a.insulator,.617)
    else {
      a.turn(a.insulator,U,y+.409,v,[[0,r*.849],[.174,r],[rise-.33,r],[rise-.187,r*.854],[rise-.187,0]],near?24:10)
      a.turn(a.band,U,y+.409,v,[[rise*.466,r*.986],[rise*.466,r*1.055],
        [rise*.538,r*1.055],[rise*.538,r*.986]],near?24:10)
      a.turn(steel,U,y+.409,v,[[rise-.192,r*.421],[rise-.073,r*.421],[rise-.073,0]],near?18:8)
    }
  }
  block(a.seam,u,y+.549,v,l*.279,1.098,2.178,.114)
  fins(a,u,y+.584,v+1.067,l*.218,.57,1,cast,6)
  hatch(a,u,v,y+1.098,l*.208,1.717,a.paint,.163)
  if(!near)return
  for(const k of sides) {
    const U=x+k*l*.376
    a.tube(k===1?steel:copper,[[U,y+.264,v],[U,y+.264,v+.926],
      [U-k*.56,y+.824,v+1.486],[U-k*.56,y+.824,q-depth*.449]],.071,.116)
  }
}

function cooling(a:Shop,b:Bay,medical:boolean){
  const { x,z,l,d,y }=b
  const { cold,hot,block,near }=a
  const h=a.h-y
  const n=medical?(hot?3:2):cold?2:3
  const length=l*.872/n
  const rows=medical&&(!hot||cold)?2:1
  const depth=d*.839/rows
  for(let j=0;j<rows;j++)for(let i=0;i<n;i++) {
    const q=x+length*(i+.5-n*.5),v=z+depth*(j+.5-rows*.5)
    const L=length-.151,D=depth-.113,H=h*((j+i)%2===1?.467:.619)
    const c=Math.min(L,D)*.111
    casing(a,q,v,[[y,L,D,c,iron],[y+.16,L,D,c,a.paint],[y+H-.119,L,D,c,zinc],
      [y+H,L-.238,D-.238,c-.07,a.seam]],a.seam)
    if(cold)hatch(a,q,v,y+H,L*.781,D*.771,a.insulator,h*.175)
    else if(hot){
      const count=medical?3:1
      for(let k=0;k<count;k++) {
        const Z=v+(k+.5-count*.5)*(D-.37)/count
        hatch(a,q,Z,y+H,L*.731,(D-.546)*.855/count,a.band,h*.189)
      }
    }else if((j+i)%3===0)fan(a,q,y+H,v,.358*Math.min(D,L),h*.277,9,false)
    else hatch(a,q,v,y+H,L*.817,D*.763,a.paint,h*.237)
    if(!near)continue
    if(j===0)fins(a,q,y+.541*H,v-D*.5,L*.654,H*.437,-1,a.seam,4)
    block(cold?copper:zinc,q,y+H*.388,v+D*.5,L*.817,.094,.235)
  }
}

// The straddle hoist is parked over its load, within the deck height.
// Polar freight uses insulated sleeves. Dry freight gets the dust screen.
function freight(a:Shop,b:Bay){
  const { x,z,l,d,y }=b
  const { block,near,cold,hot }=a
  const h=a.h-y,rail=a.h-.263
  const count=cold?1:hot?3:2
  for(let i=0;i<count;i++) {
    const step=l*.777/count,u=x+(i+.5-count*.5)*step
    const high=h*(cold?.711:hot?i===1?.636:.414:i===0?.554:.697)
    parcel(a,u,z+(hot?.464:cold?.128:0),y,step-.166,d*(hot?.479:cold?.627:.718),high,cold)
  }
  for(const s of sides) {
    const Z=z+s*d*.384
    block(iron,x,rail,Z,l*.937,.329,.277,.035)
    block(zinc,x,rail+.154,Z,l*.872,.086,.22)
    for(const k of sides) {
      const U=x+k*l*.431
      const rise=rail-y
      block(a.band,U,y+rise*.5+.135,Z,.323,rise-.27,.362,.038)
      block(iron,U,y+.214,Z,.752,.428,.581,.062)
      a.bar(a.paint,[U,rail-.933,Z],[U-.918*k,rail-.019,Z],.231,.258)
      if(near) {
        block(steel,U,y+rise*.534,Z+s*.166,.162,rise*.681,.092)
        block(caution,U,rail-.326,Z,.369,.137,.421)
      }
    }
  }
  const q=x+l*(hot?0:cold?.182:.195)
  block(a.paint,q,rail-.034,z,.743,.466,d*.813,.06)
  block(iron,q,rail-.312,z,.913,.28,d*.327,.045)
  if(hot)fins(a,x,y+h*.377,z-d*.367,l*.838,h*.64,-1,a.seam,10)
  if(!near)return
  for(const k of sides) {
    block(cold?copper:steel,q+k*.209,rail+.189,z,.116,.069,d*.749)
    block(a.band,q,rail-.127,z+k*d*.389,.917,.317,.618,.028)
    block(steel,q,rail-.596,z+k*.647,.104,.491,.117)
  }
}
