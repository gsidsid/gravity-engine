import type {Works} from '../../port/kit'
import {metal, formedTube, captive, milled} from '../../port/metalwork'
import {type V,type Coating} from '../../vessel/geometry'
import {text,map} from './booth'
import {type Design,finish as m,cast,stack,signs,strip,panel} from './section'

const walnut=metal.enamel(0x926247)
const flooring=metal.grit(0xbdb6a9)
const rubber=metal.elastic(0x252b2d)
const ink=metal.carbon(0x1c2c35)
const doorZ=9.27

// Actual U-shaped recess below the stepped podium. The entrance is cut
// 4.74 m back into the facade. Its soffit is the underside of the tower,
// its threshold is flush with the raised exterior court.
function podium(w:Works){
 const perimeter=[
  [13.22,-10.66],[15.43,-8.45],[15.43,8.45],[13.22,10.66],
  [10.1,10.66],[8.7,9.26],[8.7,5.92],[-8.7,5.92],[-8.7,9.26],
  [-10.1,10.66],[-13.22,10.66],[-15.43,8.45],[-15.43,-8.45],[-13.22,-10.66]
 ]
 const g=w.g
 for(let i=0;i<perimeter.length;i++){
  const [x,z]=perimeter[i],[u,v]=perimeter[(i+1)%perimeter.length]
  g.face([[x,-.67,z],[u,-.67,v],[u,4.73,v],[x,4.73,z]],i===6?walnut:m.iron,[v-z,0,x-u])
 }
 cast(w,flooring,[0,-.14,8.93],8.71,.326,3.43,.238)
 strip(w,rubber,0,.028,10.83,5.58,2.312)
 strip(w,m.brass,0,.031,11.966,5.556,.039)
}

// Doors, transom and fixed sidelights use independent glass, so the
// occupied space remains visible from both ends of the entrance canopy.
export function lobbyGlass(w:Works){
 for(const s of signs){
  panel(w,m.clear,1.167*s,1.466,doorZ+.011,2.183,2.621)
  panel(w,m.clear,1.167*s,3.711,doorZ-.074,2.169,1.516)
  for(let j=0;j<3;j++){
   const x=s*(3.427+j*2.08)
   panel(w,m.clear,x,1.494,doorZ-.061,1.967,2.602)
   panel(w,m.clear,x,3.709,doorZ-.061,1.967,1.532)
  }
 }
}

function entrance(w:Works,stock:Coating,close:boolean){
 const g=w.g
 g.box(ink,[0,2.857,doorZ],[17.4,.143,.19])
 g.box(m.brass,[0,2.788,doorZ+.081],[17.34,.061,.068])
 g.box(m.iron,[0,4.572,doorZ],[17.369,.278,.224])
 g.box(m.opal,[0,4.41,doorZ+.068],[16.942,.041,.097])
 g.box(m.iron,[0,3.691,doorZ-.087],[.092,1.543,.152])
 for(const s of signs){
  g.box(m.iron,[s*5.489,.11,doorZ],[6.294,.172,.16])
  for(let j=0;j<=3;j++){
   const x=s*(2.387+j*2.08)
   g.box(m.iron,[x,2.278,doorZ],[.117,4.515,.19])
   if(close){
    g.box(m.zinc,[x,2.273,doorZ+.103],[.072,4.371,.044])
    for(const y of [.29,2.658,4.224])captive(g,[x,y,doorZ+.126],.024,false)
   }
  }
  for(const x of [.064,2.274])g.box(m.zinc,[x*s,1.408,doorZ+.047],[.093,2.74,.139])
  for(const h of [.094,2.727])g.box(m.zinc,[1.166*s,h,doorZ+.044],[2.178,.129,.137])
  panel(w,stock,1.166*s,.296,doorZ+.033,2.146,.25)
  // Frosted manifestation bands at eye height continue through the
  // storefront. The two sliding leaves carry their own tactile grips.
  for(const y of [1.18,1.24]){
   panel(w,m.ivory,s*1.169,y,doorZ+.031,2.115,.029)
   panel(w,m.ivory,s*5.488,y,doorZ-.047,6.078,.029)
  }
  if(close){
   formedTube(g,m.zinc,[[s*.159,.777,doorZ+.016],[s*.159,.818,doorZ+.188],[s*.159,1.789,doorZ+.188],[s*.159,1.811,doorZ+.016]],.029,.077,10)
   g.pipe(m.brass,[s*.159,1.131,doorZ+.188],[s*.159,1.434,doorZ+.188],.036,12)
   g.box(ink,[s*2.302,1.245,doorZ+.14],[.141,.375,.133],.023)
   g.box(m.green,[s*2.302,1.339,doorZ+.212],[.086,.033,.016])
  }
 }
 g.box(ink,[0,2.933,doorZ+.227],[5.14,.312,.423])
 g.box(m.opal,[0,2.77,doorZ+.353],[4.632,.043,.095])
}

function offices(w:Works,arcade:boolean,close:boolean){
 const g=w.g
 const casing=arcade?m.reed:m.copper
 // Reception desk and route desk flank a wide route to the rear lift.
 for(const s of signs){
  const x=5.673*s
  stack(w,casing,[x,0,7.668],[.021,1.943,.398,.199],[.149,1.93,.406,.193],[.996,2.1,.492,.222])
  cast(w,m.linen,[x,1.035,7.668],2.181,.105,.556,.231)
  g.box(m.honey,[x,.887,8.155],[3.621,.051,.054])
  g.box(m.iron,[x+.396,1.286,7.63],[.082,.427,.186])
  g.box(ink,[x+.396,1.536,7.68],[.891,.541,.082],close?.036:0)
  panel(w,m.dusk,x+.396,1.546,7.725,.84,.469)
  g.box(m.zinc,[x,3.369,5.985],[3.864,.073,.194])
  g.box(m.opal,[x,3.313,6.082],[3.742,.041,.094])
  g.box(m.iron,[s*1.663,1.746,6.001],[.317,3.46,.172])
  g.box(m.zinc,[s*.735,1.492,6.018],[1.434,2.967,.124])
  panel(w,casing,s*.739,1.095,6.091,1.424,.153)
  if(close){
   if(s<0)map(w,x,2.29,6.068,true)
   else{
    panel(w,ink,x,2.269,6.087,3.164,1.593)
    text(w,arcade?'ARC':'C3',[x,2.269,6.094],.671,m.cloud)
   }
   for(let i=0;i<9;i++)g.box(walnut,[x+(i-4)*.398,.491,8.127],[.077,.702,.078],.011)
   for(let i=0;i<12;i++)g.box(casing,[s*(1.974+i*.125),2.213,6.057],[.086,4.29,.221])
  }
 }
 g.box(m.honey,[0,3.112,6.089],[3.31,.096,.163])
 text(w,'LIFT',[0,3.611,6.027],.387,m.opal)
}

function rearService(w:Works,stock:Coating,close:boolean){
 const g=w.g
 for(const s of signs){
  const x=5.143*s
  g.box(ink,[x,1.866,-10.757],[6.41,3.768,.256])
  g.box(m.hull,[x,1.716,-10.89],[5.7,3.39,.089])
  for(const q of signs)g.box(stock,[x+q*2.934,1.738,-10.907],[.206,3.491,.268])
  g.box(m.iron,[x,3.658,-11.114],[6.721,.327,1.174])
  g.box(m.opal,[x,3.46,-11.48],[5.823,.063,.147])
  w.lamp([x,3.366,-11.568],0xffdebc,2.24,-.674)
  if(!close)continue
  for(let j=0;j<16;j++)g.box(m.iron,[x,.126+j*.203,-10.943],[5.572,.048,.077])
  for(const q of signs){
    g.box(m.dusk,[x+1.107*q,1.742,-11.004],[1.932,.481,.139],.063)
    const elbow=(r:number):V=>[s*(10.26+q*.446),r,-11.077]
    formedTube(g,q>0?m.brass:m.zinc,[[s*(10.26+q*.446),.17,-10.616],elbow(.17),elbow(4.61),[s*(10.26+q*.446),4.935,-10.63]],.103,.171,12)
    for(const y of [.873,2.543,4.133]){
     g.pipe(ink,elbow(y-.063),elbow(y+.063),.145,12)
     g.box(m.iron,[s*(10.26+q*.446),y,-10.875],[.118,.11,.446])
    }
  }
 }
}

export function vestibule(w:Works,design:Design,close:boolean){
 const g=w.g,arcade=design==='arcade'
 const stock=arcade?m.reed:m.copper
 podium(w)
 entrance(w,stock,close)
 offices(w,arcade,close)
 rearService(w,stock,close)
 // The hotel opens onto the landscaped promenade. A shallow cantilever
 // shelters queues but stops well before the edge of the approach ramp.
 stack(w,stock,[0,0,11.09],[4.187,9.95,1.584,.857],[4.652,10.458,2.219,1.037],[4.912,10.573,2.218,1.153])
 cast(w,m.brass,[0,4.153,11.064],9.967,.097,1.526,.829)
 cast(w,ink,[0,4.08,11.061],9.854,.091,1.474,.817)
 g.box(m.opal,[0,4.014,12.117],[16.713,.096,.228])
 g.box(ink,[0,5.267,12.777],[8.146,1.32,.414],close?.087:0)
 text(w,arcade?'ARC':'C3',[0,5.289,13.007],.827,m.opal)
 for(const s of signs){
  const x=10.882*s
  g.box(stock,[x,2.28,10.738],[.621,4.568,.53])
  g.box(m.opal,[x,2.646,11.037],[.121,3.43,.05])
  g.box(m.iron,[x,2.767,10.918],[.488,3.833,.198])
  g.box(m.iron,[s*3.311,5.216,11.788],[.198,.783,1.696])
  if(close){
   milled(g,ink,[s*9.216,1.61,10.782],.772,1.213,.113,.112,.033)
   text(w,arcade?'A1':'B2',[s*9.216,1.745,10.857],.306,m.cloud)
   g.box(m.green,[9.216*s,1.335,10.856],[.417,.042,.038])
   g.box(m.iron,[s*9.216,.629,10.709],[.188,1.214,.238])
   cast(w,m.iron,[s*9.216,.056,10.709],.359,.088,.226,.092)
   for(let j=0;j<11;j++)g.box(arcade?walnut:m.iron,[s*(.54+j*.771),4.021,10.638],[.156,.136,1.759],.02)
  }
 }
 for(const x of [-6.383,0,6.383]){
  w.lamp([x,3.905,11.983],0xffdaac,2.706,-.771)
  w.lamp([x,4.076,7.152],0xffddbb,2.239,-.602)
  g.box(m.opal,[x,4.659,7.445],[3.79,.147,.316])
 }
 if(close){
  for(let j=-16;j<=16;j++)strip(w,m.jet,j*.163,.033,10.824,.028,2.141)
 }
}
