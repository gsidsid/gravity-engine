import { metal } from '../../../port/metalwork'
import {
  type Rig, ahead, berry, bronze, ebony, gun, nickel, oak, pair, steel, up,
} from './kit'
import { listeningPlan } from './listeningPlan'
import { biscuit, ivory, linenLamp, lit, smoke, track } from './listeningLight'

const merlot=metal.cord(0x793c40),leather=metal.cord(0xa55b37),ash=metal.grit(0xb58459)
const ochre=metal.enamel(0xca8b39),petrol=metal.enamel(0x365f5b),velvet=metal.cord(0x443137)
const eggshell=metal.ceramic(0xf1ddba)

// Laminated wraparound shell. A wide gap behind the lumbar roll reveals
// the two brass stanchions and the inside of the upholstery from the street.
function lounger(b:Rig,x:number,z:number,side:number){
  const {fine,at,rod,t,p}=b
  const n=fine?21:11,tilt=-.493*side*p.side
  const seat=p.scheme===0?leather:merlot
  const c=at(x,0,z),from=tilt-1.217,to=tilt+1.217
  t.turn(gun,c,[[.014,0],[.014,.249],[.044,.236],[.099,.085],[.351,.047],[.364,.2],[.39,0]],n,up)
  t.turn(ebony,c,[[.345,0],[.345,.189],[.391,.278],[.436,.283],[.436,0]],n,up)
  t.turn(seat,c,[[.414,0],[.414,.258],[.432,.294],[.494,.304],[.533,.275],[.546,0]],n,up)
  for(const s of pair){
    const a=tilt+.71*s
    const dx=Math.sin(a)*p.side,dz=Math.cos(a)
    rod(bronze,[x+dx*.186,.368,z+dz*.186],[x+dx*.312,.748,z+dz*.312],.016,8)
  }
  const k=fine?15:8
  t.turn(ash,c,[[.595,.294],[.596,.317],[.964,.358],[.976,.321]],k,up,from,to)
  t.turn(seat,c,[[.606,.268],[.62,.3],[.972,.335],[.986,.279]],k,up,from+.016,to-.016)
  // The inner cushion returns to the shell under the rolled leading edge.
  t.turn(seat,c,[[.99,.298],[.963,.272],[.691,.238],[.605,.268]],k,up,from+.022,to-.022)
  t.turn(bronze,c,[[.878,.341],[.882,.36],[.903,.36],[.906,.344]],k,up,from+.044,to-.044)
  if(fine){
    t.turn(velvet,c,[[.45,.292],[.454,.307],[.469,.307],[.477,.293]],n,up)
    for(const s of pair){
      const a=tilt+s*.945,dx=Math.sin(a)*p.side,dz=Math.cos(a)
      rod(nickel,[x+.314*dx,.727,z+.314*dz],[x+.345*dx,.727,z+.345*dz],.023,8)
    }
  }
}

// A conical shade with a recessed opal diffuser and a real stem into
// the upper floor, on a separate circuit above the turntable.
function pendant(b:Rig,x:number,z:number,y:number){
  const {rod,at,t,fine}=b,c=at(x,y,z),n=fine?17:9
  rod(bronze,[x,y+.061,z],[x,3.186,z],.014,7)
  rod(ebony,[x,3.09,z],[x,3.175,z],.072,11)
  t.turn(bronze,c,[[-.036,.198],[-.039,.219],[.053,.171],[.124,.053],[.13,0]],n,up)
  t.turn(linenLamp,c,[[-.062,0],[-.054,.147],[-.027,.222],[.009,.159],[.009,0]],n,up)
  if(fine)rod(eggshell,[x,y+.078,z],[x,y+.183,z],.038)
}

// Original paper jackets in the rack. The sleeves have a cutout over
// the record label or an abstract duotone cover, never another sign.
function sleeve(b:Rig,x:number,y:number,z:number,k:number){
  const {box,t,rod,at,fine}=b
  const colors=[ochre,petrol,berry,eggshell]
  box(colors[k%4],x,y,z,.321,.318,.028)
  if(k%2){
    rod(smoke,[x,y,z+.007],[x,y,z+.019],.123,17)
    rod(colors[(k+2)%4],[x,y,z+.015],[x,y,z+.027],.043,11)
    if(fine)t.band(ash,at(x,y,z+.018),-.002,.004,.087,.084,0,18,ahead)
  }else{
    box(smoke,x-.069,y-.021,z+.014,.076,.273,.009)
    rod(k===2?ochre:merlot,[x+.028,y+.039,z+.012],[x+.028,y+.039,z+.023],.096,15)
    if(fine)box(ivory,x+.059,y-.084,z+.014,.132,.021,.007)
  }
}

function library(b:Rig,x:number,w:number){
  const {box,fine,p,t}=b,first=t.pos.length/3
  const mid=x+p.hand*.172*w
  box(ebony,x,1.33,.152,w,2.585,.113)
  box(velvet,x,1.683,.204,w-.107,1.72,.132)
  box(oak,x,.405,.399,w-.033,.716,.471)
  box(ash,x,.789,.423,w+.042,.068,.553)
  const width=Math.min(1.496,w*.88)
  const count=Math.max(2,Math.floor((width-.069)/.367))
  for(const s of pair)box(ash,x+s*(w*.5-.035),1.619,.243,.073,1.81,.237)
  for(let k=0;k<2;k++){
    const y=1.153+k*.567
    box(oak,x,y,.363,width,.052,.266)
    box(bronze,x,y+.028,.477,width+.025,.047,.074)
    for(let j=0;j<count;j++)sleeve(b,x+.369*(j-(count-1)*.5),y+.181,.394,(k*3+j+p.index)%4)
  }
  if(w>2.653){
    for(const s of pair){
      const u=x+s*(w*.25+.366)
      box(ash,u,1.544,.276,.092,1.927,.152)
      box(eggshell,u,1.739,.353,.048,1.16,.024)
      box(linenLamp,u,1.751,.363,.029,1.083,.018)
    }
  }
  if(fine)for(let k=0;k<2;k++){
    const a=mid+k*.199-.14
    box(smoke,a,.865,.494,.16,.093,.224)
    box(bronze,a,.871,.605,.104,.022,.021)
  }
  box(smoke,x,2.346,.46,w-.117,.089,.48)
  box(linenLamp,x,2.302,.632,width-.04,.036,.101)
  lit(b,first,x,2.285,.656,width-.046)
}

type Tower=(b:Rig,x:number,sign:number)=>void
type Player=(b:Rig,x:number,z:number,w:number)=>void
type Deck=(b:Rig,x:number,w:number)=>void

export function pase(b:Rig,tower:Tower,player:Player,recorder:Deck){
  const {p,t,at,box,rod,mid:x,fine}=b
  const {w,h,near,far,tape,deck,sleeves,library:width}=listeningPlan(p)
  for(const s of pair){
    const u=x+s*(w*.5-.573),first=t.pos.length/3
    box(velvet,u,1.452,.114,.802,2.835,.031)
    tower(b,u,s)
    track(b,first,u,2.453,1.107,.622)
  }
  library(b,sleeves,width)
  const first=t.pos.length/3
  recorder(b,tape,deck)
  box(ebony,tape,2.455,.151,deck,.533,.101)
  const n=fine?13:7
  for(let j=0;j<n;j++){
    const d=.066+.022*(j*j%7)
    box(j%4===1?oak:ash,tape+deck*((j+.5)/n-.5),2.443,.182+d*.5,deck/n-.024,.465,d)
  }
  track(b,first,tape,2.307,1.224,deck-.102)
  // The deck is in one light, the low conversation group in the other.
  const prep=t.pos.length/3,z=p.depth-.49
  player(b,far,z,1.485)
  lit(b,prep,far,2.182,z+.18,.429)
  pendant(b,far,z+.18,2.227)
  const seats=t.pos.length/3
  for(const s of pair)lounger(b,near+.586*s,z-.045,s)
  const q=near+h*.012
  rod(bronze,[q,.014,z],[q,.639,z],.033,9)
  rod(steel,[q,.012,z],[q,.069,z],.144,14)
  t.turn(ebony,at(q,.641,z),[[-.032,0],[-.026,.193],[0,.208],[.026,.202],[.026,0]],fine?22:11,up)
  rod(biscuit,[q,.663,z+.017],[q,.678,z+.017],.09,11)
  rod(eggshell,[q,.676,z+.017],[q,.749,z+.017],.041,11,.045)
  rod(ebony,[q,.747,z+.017],[q,.751,z+.017],.035,11)
  lit(b,seats,near,1.965,z+.212,1.089)
  pendant(b,near,z+.212,2.013)
}
