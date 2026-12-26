import { type Works} from '../../port/kit'
import { technician } from '../../port/crew'
import { metal, milled, press, formedTube, captive } from '../../port/metalwork'
import { type Coating } from '../../vessel/geometry'
import { type Mount, finish as m, signs, cast, floor, panel, skin } from './section'
import { text, map, clock } from './booth'

const timber=metal.enamel(0xa86541), teak=metal.enamel(0x865338)
const black=metal.carbon(0x213338)
const mat=metal.grit(0x494849)

// The armrest is planted on the front and rear frame, not the seat slats.
// All seven backs follow the same rake and share a spar along their base.
function bench(w:Works,fine:boolean){
 const g=w.g
 for(const s of signs){
  const x=s*1.294
  cast(w,m.iron,[x,.027,0],.244,.054,.322,.087)
  cast(w,m.brass,[x,.061,0],.194,.014,.268,.058)
  g.beam(m.iron,[x,.051,.16],[x,.331,0],.181,.201)
  g.beam(m.iron,[x,.051,-.16],[x,.331,0],.176,.201)
  if(fine)for(const q of signs)for(const r of signs)g.pipe(m.zinc,[x+q*.142,.064,r*.19],[x+q*.142,.089,r*.19],.021,6)
 }
 g.box(m.iron,[0,.318,0],[4.511,.142,.134])
 const slat=(m:Coating,x:number,n:number)=>{
  const d=.636*n-.038
  skin(w,m,timber,x-d/2,x+d/2,[[.503,-.238],[.444,-.181],[.436,.043],[.462,.211],[.436,.252]],.044)
  // Ordered section of the rolled back edge, from top to bottom.
  skin(w,m,teak,x-d/2,x+d/2,[[.961,-.331],[.704,-.29],[.503,-.238]],.049)
 }
 if(!fine){
  slat(timber,0,7)
  return
 }
 for(let j=-3;j<=3;j++){
  const x=j*.636
  slat(j%2?teak:timber,x,1)
  g.beam(m.jet,[x,.358,-.209],[x,.892,-.349],.064,.093)
  g.beam(m.zinc,[x,.33,-.216],[x,.353,.231],.094,.113)
  g.pipe(m.brass,[x-.274,.937,-.324],[x+.274,.937,-.324],.021,10)
 }
 for(const i of [-3.5,-1.5,1.5,3.5]){
  const x=i*.636
  formedTube(g,m.zinc,[[x,.368,-.129],[x,.664,-.129],[x,.65,.192],[x,.38,.192]],.025,.086,10)
  g.beam(m.graphite,[x,.665,-.036],[x,.657,.106],.047,.075,.012)
 }
}

// Fixed station wayfinding. Each side of the board is fitted separately so
// passengers facing in opposite directions see a correctly handed arrow.
function board(w:Works,id:string,fine:boolean,ahead:number) {
 const g=w.g
 const stock=id==='A'?m.reed:m.copper
 if(!fine){
  g.box(black,[0,2.86,0],[4.388,.78,.188])
  panel(w,stock,-1.688,2.87,.097,.88,.722)
 }else{
  milled(g,black,[0,2.86,0],4.388,.784,.188,.102,.032)
  press(g,m.zinc,[0,2.86,.086],[[0,4.343,.741,.097],[.022,4.304,.694,.076],[.034,4.24,.633,.054],[.001,4.236,.627,.051,m.jet]])
  panel(w,stock,-1.673,2.86,.101,.868,.62)
  for(const s of signs)for(const q of signs)captive(g,[2.034*s,2.86+.257*q,.096],.026,false)
 }
 text(w,id==='A'?'A1':'B2',[-1.692,2.863,.113],.409,m.opal)
 text(w,'RAIL',[-.401,2.861,.106],.332,m.cloud)
 text(w,'LIFT',[1.054,2.859,.106],.201,m.cloud)
 for(const s of signs) g.beam(m.opal,[1.71+s*.11,2.862,.113],[1.71,2.862+ahead*.135,.113],.037,.031)
 g.box(m.opal,[1.71,2.861,.114],[.032,.27,.031])
 g.box(m.cloud,[0,2.441,0],[3.45,.041,.073])
 w.lamp([0,2.397,.148],0xbde9ef,1.723,-.56)
 for(const t of signs){
  g.box(m.jet,[1.821*t,3.453,0],[.061,.499,.096])
  if(fine)g.box(m.brass,[1.821*t,3.307,.009],[.079,.108,.11])
 }
}

function support(w:Works,fine:boolean){
 const g=w.g
 cast(w,m.graphite,[0,.134,0],.286,.271,.438,.087)
 cast(w,m.brass,[0,.29,0],.226,.06,.397,.103)
 cast(w,m.iron,[0,1.948,0],.186,3.333,.314,.075)
 g.beam(m.graphite,[0,3.725,-.276],[0,3.725,5.326],.168,.199)
 g.beam(m.iron,[0,3.031,0],[0,3.721,1.317],.139,.163)
 for(const s of signs){
  g.box(m.cloud,[s*.188,2.449,0],[.038,1.017,.106])
  if(fine)g.box(m.brass,[s*.127,.881,.311],[.074,.886,.057])
 }
 if(!fine)return
 for(let j=0;j<5;j++)g.box(m.jet,[0,1.113+.112*j,.319],[.284,.064,.058])
 g.box(m.zinc,[0,3.619,0],[.351,.144,.496],.062)
}

function terminal(w:Works,fine:boolean){
 const g=w.g
 cast(w,m.graphite,[0,.071,0],1.584,.14,.427,.119)
 cast(w,black,[0,1.169,0],1.421,2.239,.283,.102)
 cast(w,m.zinc,[0,2.391,.092],1.52,.162,.424,.113)
 cast(w,m.jet,[0,2.47,.092],1.431,.056,.369,.083)
 map(w,0,1.52,.317,fine)
 g.box(m.honey,[0,2.298,.454],[2.273,.06,.071])
 w.lamp([0,2.156,.633],0xffd292,1.298,-.492)
 if(!fine)return
 for(const s of signs){
  g.box(m.brass,[s*1.367,1.176,.231],[.073,2.063,.114])
  g.box(m.iron,[s*1.356,.304,.332],[.212,.449,.154],.041)
  g.box(black,[s*.76,.52,.313],[.967,.187,.096],.032)
  g.box(m.green,[s*.72,.508,.372],[.576,.034,.022])
 }
}
function luggage(w:Works,fine:boolean){
 const g=w.g
 const stock=m.copper
 if(fine){
  milled(g,stock,[0,.376,0],.493,.619,.322,.074,.042,6)
  milled(g,teak,[0,.394,.159],.42,.538,.056,.082,.016,5)
  for(let j=-2;j<=2;j++)g.box(mat,[.073*j,.417,.188],[.023,.384,.019],.005)
  formedTube(g,m.zinc,[[-.113,.665,0],[-.113,.927,0],[.113,.927,0],[.113,.665,0]],.014,.048,8)
  g.box(m.graphite,[0,.922,0],[.162,.033,.054],.009)
  for(const t of signs)for(const u of signs){
   g.pipe(m.graphite,[t*.151,.05,u*.116],[t*.212,.05,u*.116],.05,12)
   g.pipe(m.zinc,[t*.174,.05,u*.116],[t*.22,.05,u*.116],.031,10)
  }
 }else cast(w,stock,[0,.364,0],.252,.668,.162,.051)
}

// Keep circulation and door setbacks explicit. The fixed boarding groups
// wait beside the queue markings. The central aisle is always passable.
export function publicRealm(mount:Mount){
 const {pose,part,site,far}=mount
 if(far)return
 const seats=signs.flatMap(s=>[-53.66,-39.321,-6.491,6.41,39.54,54.19].map(x=>pose(x,floor,s*16.149,s>0?Math.PI:0)))
 for(const t of signs)for(const s of signs)seats.push(pose(t*17.441,.002,s*34.217,t*Math.PI/2))
 part('chairs',w=>bench(w,false),seats,w=>bench(w,true),57)
 part('line map',w=>terminal(w,false),signs.map(s=>pose(-17.918,floor,s*16.032,s>0?Math.PI:0)),w=>terminal(w,true),42)
 const columns=[]
 for(const s of signs){
  for(const x of [-50.37,50.37]){
   columns.push(pose(x,floor,s*15.794,s>0?Math.PI:0))
   const id=s>0?'A':'B'
   for(const t of signs){
    // A reader is facing local +X when t=1. The lift always lies at x=-27.
    const ahead=t*Math.sign(-27-x)
    const sign=pose(x-t*.112,floor,s*12.679,t*Math.PI*.5)
    part('route '+id+ahead,w=>board(w,id,false,ahead),[sign],w=>board(w,id,true,ahead),69)
   }
  }
 }
 part('stanchion',w=>support(w,false),columns,w=>support(w,true),70)
 part('platform time',w=>clock(w,0,0,0,false),[pose(-27,17.464,-17.08),pose(-27,17.464,17.08,Math.PI)],w=>clock(w,0,0,0,true),52)
 const passengers=[
  [-43.66,-13.24,.13],[-42.937,-12.675,1.022],[-8.963,-11.298,.29],[8.132,-11.023,-.173],
  [18.76,-15.841,2.871],[31.46,-12.933,1.05],[31.847,-12.41,-2.17],[47.849,-15.61,1.601],
  [-33.7,14.7,2.638],[-32.96,14.244,1.361],[5.41,10.236,2.964],[23.156,16.11,-.027],
  [53.8,11.4,2.617]
 ]
 const bags=[]
 for(let task=0;task<3;task++){
  const crowd=[]
  for(const [i,[x,z,r]] of passengers.entries()){
   if((i+(site.seed>>>0))%3!==task) continue
   // Keep the café and ticket line active, while arrivals vary by service.
   if(i!==4&&i!==11&&((site.seed>>>(i%8))&3)===2)continue
   const person=pose(x,floor+.005,z,r,task===1?.979:1)
   crowd.push(person)
   if(i===3||i===5||i===8||i===12)bags.push(pose(x-.613,floor+.005,z+.123,r+.478))
  }
  const name=task===0?'frost':task===1?'copper':'range'
  part('traveller '+task,w=>technician(w,name,task,false),crowd,w=>technician(w,name,task,true),24)
 }
 part('baggage',w=>luggage(w,false),bags,w=>luggage(w,true),32)
}
