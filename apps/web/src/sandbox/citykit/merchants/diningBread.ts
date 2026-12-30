import type { V } from '../../vessel/geometry'
import { Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import type { counterBench } from '../fitout/dayBake'

type Bench=ReturnType<typeof counterBench>
const rye=metal.grit(0x98532c),malt=metal.grit(0x693418),crumb=metal.grit(0xe2b975)
const flax=metal.cord(0xc2ae87),fold=metal.cord(0x897158)
const brass=metal.turned(0x976b3c),steel=metal.satin(0x858785),nickel=metal.turned(0xb8b3a6)
const tray=metal.carbon(0x424640),iron=metal.carbon(0x29292a),rubber=metal.elastic(0x14191a)
const fired=metal.ceramic(0x813a22),ash=metal.grit(0xa37b4e),paper=metal.grit(0xcdbc88)
const pilot=metal.optic(0xc36e28),milk=metal.optic(0xf6d894)
const signs=[-1,1]

// Pan bread has a straight standing base, a baked dome and a distinct
// cut face. Draw a small batch on the board where it is being portioned.
function crumbFace(b:Bench,x:number,y:number,z:number,depth:number,heel=false){
  const {t,mid,fine}=b
  const n=fine?14:mid?9:6
  const trail:V[]=[[-.106,-.003,0],[.104,-.003,0],[.113,.011,0]]
  for(let j=0;j<=n;j++){
    const p=j*Math.PI/n
    trail.push([.119*Math.cos(p),.129+.083*Math.sin(p),0])
  }
  trail.push([-.114,.012,0])
  function ring(off:number,shrink:number){
    return trail.map(([a,h]):V=>[x+a*shrink,y+.103+(h-.103)*shrink,z+off])
  }
  const top=ring(.5*depth,1),bottom=ring(-.5*depth,heel?.875:1)
  t.face(bottom,malt,[0,0,-1])
  t.face(top,rye,Z)
  for(const [i,a] of top.entries()){
    const k=(i+1)%top.length
    t.face([a,top[k],bottom[k],bottom[i]],i===0||i%5===3?malt:rye,
      [a[0]+top[k][0]-2*x,a[1]+top[k][1]-2*y-.204,0])
  }
  const z0=depth*.5
  const cut=ring(z0+.003,.931),root=ring(z0-.004,.935)
  t.face(cut,crumb,Z)
  for(const [i,a] of cut.entries()){
    const k=(i+1)%cut.length
    t.face([a,cut[k],root[k],root[i]],crumb,
      [a[0]+cut[k][0]-2*x,a[1]+cut[k][1]-2*y-.204,0])
  }
  if(!fine)return
  for(let j=0;j<(heel?16:6);j++){
    const u=x+.084*Math.sin(j*12.84+.44)
    const h=y+.087+.063*Math.sin(j*4.357+.2)
    t.pipe(j%3?ash:rye,[u,h,z+z0-.0005],[u,h+.0003,z+z0+.0039],.0017+.0011*(j%4),6)
  }
}

export function cutBatch(b:Bench,x:number,y:number,z:number){
  const {line,t,mid,fine}=b
  line(ash,x,y+.016,z,1.329,.042,.431,.009)
  line(rye,x-.013,y+.015,z+.213,1.209,.012,.016)
  crumbFace(b,x-.365,y+.036,z-.017,.3,true)
  crumbFace(b,x-.347,y+.036,z+.165,.047)
  // Offset slices dry flat. The layers touch the board through a lip
  // and the visible cut face stays above the mechanical retaining rail.
  for(let j=0;j<3;j++){
    const a=x-.014+j*.025,u=z+.014-j*.011
    line(rye,a,y+.05+.031*j,u,.237,.036,.213,.013)
    line(crumb,a,y+.066+.031*j,u,.206,.009,.189,.004)
  }
  t.beam(nickel,[x+.183,y+.041,z+.117],[x+.453,y+.084,z-.02],.011,.074)
  t.beam(iron,[x+.417,y+.093,z-.008],[x+.574,y+.087,z-.119],.037,.052)
  if(mid){
    for(const s of signs)line(brass,x+s*.548,y+.034,z+.134,.108,.014,.026)
    if(fine)for(let j=0;j<11;j++){
      const a=x-.22+.166*Math.sin(j*4.241),u=z-.033+.171*Math.sin(j*.852)
      line(j%4?crumb:rye,a,y+.038,u,.005+.003*(j%3),.007,.007)
    }
  }
}

// A folded cloth is held by its weighted selvedge, one end rolled up
// around the remaining dough. Its ends turn over at different stations.
export function flourFold(b:Bench,x:number,y:number,z:number){
  const {t,line,mid,fine}=b
  t.loft(fold,[[-.305,.047,.109,.019,.045],[-.241,.061,.156,.028,.057],
    [.187,.066,.155,.027,.06],[.295,.031,.119,.016,.032]],[x,y,z])
  t.loft(flax,[[-.289,.033,.148,.023,.084],[-.21,.062,.163,.039,.099],
    [.069,.043,.153,.023,.104],[.169,.026,.147,.019,.142],
    [.198,.039,.14,.023,.149],[.244,.057,.12,.038,.127]],[x,y,z-.013])
  t.pipe(flax,[x-.209,y+.13,z+.126],[x+.139,y+.108,z+.121],.045,mid?11:6)
  if(!mid)return
  line(fired,x+.072,y+.149,z-.029,.038,.014,.301)
  line(iron,x+.042,y+.145,z-.035,.012,.017,.263)
  if(fine)for(let j=-2;j<=2;j++){
    const h=y+.109+j*.008
    t.beam(fold,[x-.232,h,z-.108],[x-.101,h+.015,z-.192],.007,.009)
  }
}

export function bagPress(b:Bench,x:number,y:number,z:number){
  const {line,t,mid,cold}=b
  const sleeve=cold?iron:fired
  line(tray,x,y+.019,z,.593,.049,.367,.009)
  line(steel,x-.137,y+.114,z-.095,.17,.174,.125,.019)
  line(sleeve,x,y+.189,z-.023,.524,.059,.235,.019)
  line(brass,x,y+.136,z+.071,.496,.054,.034)
  line(paper,x+.051,y+.078,z+.062,.329,.077,.222,.004)
  line(flax,x+.043,y+.078,z+.164,.271,.059,.037)
  t.pipe(nickel,[x-.184,y+.188,z+.048],[x-.184,y+.188,z+.12],.043,mid?12:6)
  if(!mid)return
  t.beam(steel,[x-.183,y+.188,z+.111],[x+.071,y+.225,z+.134],.021,.022)
  t.beam(sleeve,[x+.044,y+.222,z+.132],[x+.222,y+.229,z+.139],.039,.034)
  line(iron,x+.098,y+.191,z+.092,.116,.019,.028)
  line(pilot,x+.119,y+.193,z+.108,.052,.011,.009)
}

// Range uses a double-deck hearth with independent doors and a separate
// cutting block. Customers see the last loaf being divided and bagged.
export function deckBakery(b:Bench){
  const {line,t,shell,fine,mid,cap}=b
  const oven=-4.011
  line(iron,oven,1.074,.739,1.713,.102,.674,.013)
  line(shell,oven,1.512,.728,1.681,.864,.611,.027)
  line(steel,oven,1.912,.743,1.713,.089,.683,.009)
  line(iron,oven,1.946,.817,1.598,.044,.415)
  for(const j of [0,1]){
    const u=oven-.107,h=1.293+j*.37
    line(tray,u,h,1.039,1.338,.347,.072,.024)
    line(rubber,u,h+.021,1.081,1.183,.179,.029,.017)
    line(fired,u,h+.029,1.095,1.078,.128,.025,.016)
    line(iron,u,h+.041,1.109,1.021,.091,.014,.007)
    line(j?pilot:ash,u,h+.012,1.115,.868,.014,.008)
    for(const s of signs)line(steel,u+.533*s,h-.104,1.104,.054,.066,.112)
    t.pipe(nickel,[u-.609,h-.104,1.149],[u+.609,h-.104,1.149],.023,mid?10:6)
    if(!mid)continue
    for(const s of signs){
      line(steel,u+.619*s,h+.111,1.078,.057,.073,.026)
      if(fine)cap(u+.619*s,h+.109,1.091)
    }
    t.pipe(tray,[oven+.676,h,1.019],[oven+.676,h,1.068],.114,14)
    t.pipe(j?brass:nickel,[oven+.676,h,1.063],[oven+.676,h,1.109],.078,13)
    t.beam(iron,[oven+.676,h,1.11],[oven+.645,h+.042,1.111],.01,.011)
    line(j?milk:rubber,oven+.674,h+.135,1.032,.104,.027,.028)
  }
  if(mid)for(let j=-4;j<=4;j++)line(rubber,oven+.151*j,1.92,1.086,.108,.033,.021)
  // The task lamp clips to a single folded end. Keep both hands clear.
  line(steel,-3.042,1.451,.497,.087,.856,.118)
  line(shell,-2.471,1.836,.617,1.291,.085,.32,.012)
  line(iron,-2.484,1.794,.739,1.174,.043,.09)
  line(milk,-2.482,1.772,.744,1.139,.024,.068)
  cutBatch(b,-2.42,1.029,.811)
  // A low open packing rack and a bag sealer replace the third tray.
  const x=-1.18
  line(shell,x,1.099,.759,.937,.151,.637,.012)
  line(iron,x,1.092,1.067,.709,.079,.042)
  line(brass,x+.042,1.092,1.086,.386,.044,.039)
  bagPress(b,x+.025,1.173,.811)
  for(const s of signs)line(steel,x+.43*s,1.332,.519,.061,.591,.127)
  line(ash,x,1.609,.706,.978,.051,.51,.011)
  flourFold(b,x+.069,1.632,.712)
}
