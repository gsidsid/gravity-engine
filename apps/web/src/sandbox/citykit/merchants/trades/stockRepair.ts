import { metal } from '../../../port/metalwork'
import { type Rig, ahead, bronze, ebony, edge, gun, milk, nickel, oil, pair,
  pearl, seal, soot, steel, warm, zinc } from './kit'
import { workLight } from './stockLight'

const paint=metal.enamel(0x885038),cast=metal.carbon(0x353942),ochre=metal.enamel(0xb37532)
const iron=metal.turned(0x393937),card=metal.grit(0xb9a88a)

// Positive catches retained by hinged wire bails. The upper handle
// straddles the gasket and leaves a working hand-width between sockets.
export function handCase(b:Rig,x:number,z:number){
  const {box,plate,rod,fine}=b
  for(const s of pair){
    const a=x+s*.103
    plate(gun,a,1.26,z,.089,.057,.092,.012)
    rod(nickel,[a,1.251,z],[a,1.333,z],.017,9)
    const v=x+s*.257
    box(seal,v,1.185,z+.22,.036,.069,.031)
    box(nickel,v,1.198,z+.233,.052,.014,.017)
    plate(gun,x+s*.378,1.006,z+.175,.084,.094,.051,.012)
    box(steel,x+s*.371,1.135,z+.185,.039,.136,.023)
    if(fine)b.bolt(x+s*.378,1.01,z+.2005,.009)
  }
  rod(ebony,[x-.123,1.323,z],[x+.124,1.323,z],.027,13)
  box(card,x+.067,1.067,z+.188,.167,.061,.011)
  if(fine){
    box(oil,x+.04,1.063,z+.194,.074,.026,.008)
    for(let j=0;j<4;j++)box(gun,x-.135+.028*j,1.062,z+.187,.014,.041,.012)
  }
}

// Spare compressor on the lower shelf. Keep the area behind it open
// for a hand around the drive end and the old lifting eye.
export function compressor(b:Rig,x:number,w:number){
  const {p,rod,t,at,box,fine,ice,dry}=b
  const first=t.pos.length/3
  const wide=w>1.854
  const u=x+(wide?-.16*w:.064)
  const n=fine?21:12,y=1.193,z=.396
  box(cast,u,1.009,z,.569,.071,.319)
  for(const s of pair)box(steel,u+s*.134,1.069,z,.073,.152,.227)
  rod(dry?paint:ice?steel:b.field,[u-.236,y,z],[u+.207,y,z],.16,n)
  for(const s of pair){
    const a=u+s*.188
    rod(zinc,[a-.025,y,z],[a+.026,y,z],.168,n)
    b.bolt(a,y,z+.168)
  }
  rod(gun,[u+.213,y,z],[u+.285,y,z],.117,n,.048)
  rod(edge,[u+.26,y,z],[u+.391,y,z],.043,n)
  box(steel,u-.026,1.347,z,.207,.089,.159)
  box(seal,u-.019,1.393,z,.128,.024,.153)
  box(ebony,u-.026,1.198,.546,.207,.098,.039)
  box(card,u-.029,1.193,.564,.173,.063,.019)
  if(fine){
    box(gun,u-.052,1.196,.575,.077,.029,.011)
    for(let j=-3;j<=3;j++){
      const theta=1.641+j*.405
      rod(steel,[u-.141,y+.163*Math.cos(theta),z-.163*Math.sin(theta)],
        [u+.152,y+.163*Math.cos(theta),z-.163*Math.sin(theta)],.014,6)
    }
  }
  if(wide){
    const v=x+w*.214
    box(ebony,v,1.024,z,.534,.106,.29)
    rod(iron,[v,1.238,.322],[v,1.238,.513],.176,14)
    t.band(ice?zinc:bronze,at(v,1.238,.507),-.017,.027,.168,.104,0,fine?23:11,ahead)
    rod(gun,[v,1.238,.493],[v,1.238,.54],.061,11)
    box(steel,v,1.232,.542,.038,.132,.022)
  }
  const a=x+.042*p.hand
  box(gun,a,1.596,.593,w-.314,.087,.153)
  box(ice?warm:milk,a,1.548,.631,w-.432,.041,.064)
  workLight(b,first,a,1.524,.702,w*.506)
}

// Copper drop-out canister and Frost defrost valves use the same
// cupboard dimensions as the original yard equipment.
export function controls(b:Rig,x:number){
  const {box,rod,ice,fine}=b
  for(const s of pair){
    const u=x+s*.331
    box(gun,u,1.141,.682,.063,1.731,.069)
    box(ice?zinc:bronze,u,1.184,.716,.031,.476,.034)
    if(fine)b.bolt(u,1.804,.7165,.013)
  }
  if(!ice){
    for(const y of [1.146,1.743])rod(edge,[x,y-.031,.694],[x,y+.011,.694],.151,14)
    box(gun,x,1.443,.824,.119,.212,.023)
    box(card,x,1.453,.836,.102,.159,.014)
    if(fine)box(soot,x,1.493,.845,.067,.037,.008)
  }else{
    box(oil,x-.136,.411,.752,.193,.116,.048)
    box(pearl,x-.121,.443,.774,.094,.021,.013)
  }
  box(ochre,x,1.937,.701,.293,.094,.069)
}
