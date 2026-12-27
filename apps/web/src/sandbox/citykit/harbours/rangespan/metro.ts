import { type Yard, ink, sides, zinc } from '../../../urban/admiralty/works'
import { label, legend as notice } from '../../../port/legends'
import { number as mark } from '../../../berths/markings'
import { X } from '../../../vessel/geometry'
import { cast, jamb, lamp, legend, pad, slab, weld } from '../../fabric/armour'
import { brass, fir, gallery, nickel, ochre, porcelain, sight, strip, tread } from '../lofts/fabric'
import { inland, returnWall } from '../reveal'
import { bays, ice, lights, roof, schist, seams, soot, strake, wash } from './joinery'
import { metro } from './layout'

const {bed,centre,tracks,end}=metro
const stop=1170, span=end-stop, middle=(stop+end)*.5

// Two recessed linear motors with flush running surfaces. The last
// station of each rail and its dark bedding is precisely the +X joint.
// No stripe or guided vehicle projects into the through clearance.
function rails(d:Yard,z:number) {
  const {box,mid,fine}=d
  box(tread,middle,bed-1.17,z,span,1.44,11.4)
  box(cast,middle,bed-.57,z,span,.7,2.58)
  box(brass,middle,bed-.27,z,span,.36,.58)
  for(const s of sides){
    box(fir,middle,bed-.695,z+2.08*s,span,.85,1.11)
    box(nickel,middle,bed-.19,z+2.08*s,span,.38,.44)
    box(s===1?ochre:d.lip,middle,bed-.41,z+4.36*s,span,.17,.48)
  }
  if(!mid)return
  const n=fine?176:67
  for(let j=0;j<n;j++){
    const x=stop+span*(j+.5)/n
    box(weld,x,bed-.427,z,1.44,.25,7.97)
    if(fine&&j%4===0)for(const s of sides)box(zinc,x,bed-.284,z+s*3.24,.53,.19,.79)
  }
}

function lobby(d:Yard,x:number,z:number,name:string,n:number){
  const {box,mid,fine}=d
  slab(d,[x,bed+11,60,22,3],z-1,z+.87,ink,.27)
  jamb(d,[x,bed+9,38,18,1.9],z+.74,1.73,1.08,nickel)
  for(const s of sides){
    const p=x+s*8.72
    box(ice,p,bed+9,z+1.29,17.01,15.81,1.13)
    box(d.glass,p,bed+10,z+1.89,13.79,8.17,.26)
    box(sight,p,bed+14.6,z+2.17,13.22,.33,.68)
    if(mid){
      box(weld,p,bed+1.25,z+2.44,17.19,1.38,2.83)
      for(let j=-2;j<=2;j++)box(cast,p+j*2.73,bed+9.9,z+2.07,.24,8.72,.38)
      const u=x+24*s
      box(fir,u,bed+6,z+1.1,6,8.1,1.3)
      notice(d.t,s<0?label.lift:label.transit,[u,bed+7.3,z+1.78],5.6,1.42,.54)
      if(fine)for(let i=0;i<4;i++)box(i===n?lamp:nickel,u,bed+4.39+.45*i,z+1.81,1.93,.17,.21)
    }
  }
  legend(d,name,x,bed+20.16,z+.891,45,2.82,sight)
  for(const s of sides)mark(d.g,n,[x+24*s,bed+15.94,z+.97],X,[0,-1,0],5.73,lamp[0])
}

// Inner faces are measured looking out of the station. Reverse the
// alignment on the south platform to keep all lettering front-facing.
function platform(d:Yard,north:boolean) {
  const {box,mid,fine}=d
  const s=north?-1:1, edge=centre+s*22, wall=centre+s*36
  const inside=north?d:inland(d,0,wall)
  const back=north?wall:0
  box(ice,middle,bed-1.11,edge+s*31,span,2.22,62)
  box(ochre,middle,bed+.052,edge+s*1.84,span,.164,.566)
  box(tread,middle,bed+.027,edge+s*3.93,span,.162,1.59)
  box(d.spine,middle,bed+13.21,wall+s*25,span-4,26.42,50)
  box(d.alum,middle,bed+26.33,wall+s*19,span-3,7.1,63)
  const entries=north?[1275,2210,3080]:[1420,2350,3140]
  for(const [j,x] of entries.entries()){
    lobby(inside,north?x:-x,back,j===1?'LIFTS':j===0?'ARRIVALS':'CITY LINE',j+1)
  }
  for(let i=0;i<28;i++){
    const x=1208+i*83, u=north?x:-x
    if(entries.every(p=>Math.abs(p-x)>68)){
      inside.box(ink,u,bed+11,back+.24,72,17.33,1.44)
      lights(inside,u,bed+12,back+1.03,66,12.73,true)
      strip(inside,u,bed+4.61,back+1.07,63,i%4?sight:lamp)
    }
    box(i%3===1?lamp:sight,x,bed+22.67,wall-10*s,51,.47,1.61)
    d.g.lamp([x,bed+22.31,wall-10*s],i%3===1?lamp[0]:sight[0],2.71,3+i/84)
    if(!mid)continue
    box(cast,x,bed+.114,edge+7*s,.32,.247,12.96)
    if(fine)for(const k of sides){
      const a=x+35*k
      box(nickel,a,bed+.103,edge+3.98*s,4.89,.094,1.84)
      box(strake,a,bed+.163,edge+3.98*s,2.32,.081,.85)
    }
  }
}

// The suspended platform is borne by three rear piers and the arrival
// lift. Clipped corners stop short of the urban guideway at x = 3520.
export function platforms(d:Yard) {
  const {box,mid}=d
  pad(d,2310,centre,2418,184,-460,-431,32,schist,2.7)
  pad(d,2310,centre,2420,186,-434,bed-1.47,22,d.alum,1.04)
  box(soot,middle,bed-1.14,centre,span,1.16,44)
  for(const z of tracks)rails(d,z)
  platform(d,true)
  platform(d,false)
  pad(d,1135,centre,70,167,bed-1.71,-385,11,wash,1)
  const wall=returnWall(d,stop,centre)
  for(const s of sides){
    wall.box(ink,s*8,bed+8,.61,13,14,2.47)
    wall.box(strake,s*8,bed+4,2.42,12,6,3.68)
    wall.box(lamp,s*8,bed+12,1.91,9,.84,.59)
    if(mid)for(const j of sides)wall.t.pipe(nickel,[s*8+j*3,bed+4,3],[s*8+j*3,bed+4,7],1.84,12)
  }
  pad(d,2310,centre,2420,196,-387,-373,21,soot,1.86)
  pad(d,2310,centre,2410,191,-375,-360,22,strake,1.72)
  for(let j=0;j<17;j++){
    const x=1240+j*137
    box(cast,x,-387.73,centre,26,2.93,59)
    box(j%4?sight:lamp,x,-389.21,centre,12,.89,34)
  }
  // Break the exterior passenger galleries where the main lift lands.
  for(const [x,w,n] of [[1692,927,7],[2956,995,8]])bays(d,x,-404,-1404,w,17,n,4)
  seams(inland(d,2290,-1576),0,-404,0,2106,17,19)
  seams(d,2310,-426,-1397,2210,12,17)
}

export function entrances(d:Yard) {
  // Three distinct transfer heads over the sheltered platforms.
  for(const [x,w,z,v,h,id] of [
    [1335,374,-1489,166,-319,1],
    [2330,364,-1478,181,-299,2],
    [3065,317,-1484,149,-326,3],
  ]){
    pad(d,x,z,w,v,-361,h-21,23,id===2?strake:wash,1.31)
    pad(d,x,z,w-32,v-24,h-24,h,16,porcelain,1.09)
    const face=z+v*.5, y=(h-381)*.5, height=Math.min(18,h+336)
    slab(d,[x,y,163,height,3],face-1,face+2,soot,1.42)
    legend(d,id===2?'RANGE METRO':id===1?'AIRPORT':'CITY LINE',x,y,face+2.03,137,height*.65,sight)
    roof(d,x,h,z,w-68,v-49,6,id!==3)
    const rear=inland(d,x,z-v*.5+12)
    gallery(rear,0,h-11,1.79,w-93,12,id+21)
    for(const s of [-1,1] as const){
      const endWall=returnWall(d,x+s*w*.5,z,s)
      seams(endWall,0,y,0,v-66,height,3)
    }
  }
}
