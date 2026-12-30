import { type Yard, ink, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { cast, pad, slab, weld } from '../../fabric/armour'
import { watch } from '../../interline/headworksStock'
import { hands, cyan, pearl, placard } from './airType'
import { bank, lounges } from './gateSeating'
import type { LocalPad } from './locations'

const chalk=metal.grit(0xc9cabe),spruce=metal.enamel(0x24615b)
const slate=metal.grit(0x6c7b79),well=metal.glass(0x57747c)

// Occupied waiting galleries in the pale concrete spandrel. The
// projecting edge is hung off two short rods, leaving a seat recess.
function gallery(d:Yard,y:number,i:number){
  const {box,t,mid,fine}=d
  pad(d,0,1.557,19.611,4.683,y+5.437,y+12.871,.863,d.service,.278)
  pad(d,0,2.305,21.526,6.917,y+4.828,y+5.744,.818,chalk,.171)
  pad(d,0,1.862,20.957,5.538,y+11.996,y+13.421,.774,spruce,.26)
  watch(d,0,y+9.287,3.8985,18.328,4.264,6)
  slab(d,[0,y+2.616,18.937,5.461,.889],-.617,.744,slate,.118)
  placard(d,['DEPARTURES','VALLEY','LOUNGE'][i],0,y+3.434,.787,10.776,1.331)
  box(pearl,0,y+4.838,4.816,14.35,.213,.756)
  for(const s of hands){
    const a=s*8.231
    t.pipe(zinc,[a,y+5.421,5.356],[a,y+15.231,.119],.163,mid?10:6)
    box(spruce,a,y+15.493,.116,1.43,1.85,1.764)
    box(d.lip,a,y+5.464,5.328,.78,1.25,.637)
    bank(d,s*4.391,y,1.312,6)
    if(fine){
      box(ink,a,y+2.892,.773,1.194,3.629,.34)
      box(cyan,a,y+2.91,.949,.166,3.054,.084)
    }
  }
}

// A pair of blade columns under the suspension beam. The valley side
// carries the light stair. The opposite side has a high inspection rail.
function saddle(d:Yard,x:number,y:number,z:number){
  const {box,t,mid,fine}=d
  for(const s of hands){
    const a=z+s*9.879
    pad(d,x,a,5.594,4.386,y-.227,y+.851,.666,slate,.197)
    pad(d,x,a,2.934,2.746,y+.788,y+16.651,.429,spruce)
    for(const k of hands){
      const p=x+k*1.748
      pad(d,p,a,1.054,3.711,y+.528,y+17.753,.312,chalk)
      t.beam(chalk,[p,y+9.621,a],[p,y+15.978,a-s*6.357],1.27,1.058)
      if(mid){
        t.pipe(weld,[p,y+5.342,a-s*1.421],[p,y+15.989,a-s*7.21],.139,fine?10:6)
        box(ink,p,y+4.318,a-s*1.836,.651,6.367,.166)
        box(cyan,p,y+4.318,a-s*1.929,.174,5.941,.116)
      }
    }
    box(ink,x,y+5.918,a-s*1.381,1.866,10.641,.377)
    box(pearl,x,y+5.27,a-s*1.585,.536,8.737,.137)
    if(mid)for(const k of hands)t.pipe(d.lip,[x+k*.811,y+.559,a-s*1.644],
      [x+k*.811,y+9.23,a-s*1.644],.122,8)
    if(fine)for(let j=0;j<6;j++)
      box(j===4?d.fire:slate,x,y+1.382+j*.418,a-s*1.684,1.117,.167,.146)
  }
  box(chalk,x,y+16.742,z,5.063,2.231,35.72)
  box(spruce,x,y+15.391,z,4.898,1.276,22.368)
  box(ink,x,y+14.663,z,3.463,.35,16.277)
  box(pearl,x,y+14.488,z,2.511,.164,14.353)
}

export function hallRange(d:Yard,pads:LocalPad[],e:number,w:number){
  const {box,t,mid,fine}=d,{x,y}=pads[1],z=e-31.12
  const n=Math.round(w/19.25),pitch=w/n
  lounges(d,pads,e,gallery)
  for(const p of pads)for(const s of hands)saddle(d,p.x+s*46.38,y,z)
  // Broad, apparently luminous light wells are framed between the
  // crossheads. Two edge catwalks hang clear of the deep central void.
  box(well,x,y+17.39,z,w,.523,13.674)
  for(const s of hands){
    const a=z+s*7.132
    box(spruce,x,y+16.461,a,w-.628,2.456,1.246)
    box(cyan,x,y+15.137,a,w-1.723,.237,.456)
    box(chalk,x,y+14.636,z+s*13.294,w+.317,6.398,6.931)
    box(spruce,x,y+11.661,z+s*11.411,w+.126,.933,5.364)
    box(ink,x,y+11.193,z+s*9.821,w-.264,.379,1.744)
    box(pearl,x,y+11.03,z+s*9.811,w-.791,.209,.613)
    if(mid){
      t.pipe(cast,[x-w*.5,y+12.312,z+s*9.377],[x+w*.5,y+12.312,z+s*9.377],.484,10)
      for(let j=0;j<n;j++){
        const u=x+pitch*(j+.5-n*.5)
        box(d.lip,u,y+13.768,z+s*9.772,1.127,4.153,1.463)
        if(fine){
          box(slate,u,y+11.433,z+s*8.915,1.943,.917,.633)
          box(cyan,u,y+11.306,z+s*8.591,1.17,.132,.113)
        }
      }
    }
  }
  for(let i=0;i<n;i++){
    const u=x+pitch*(i+.5-n*.5)
    box(spruce,u,y+16.913,z,1.516,1.286,14.281)
    box(pearl,u,y+16.262,z,.533,.184,11.63)
    if(mid)for(const k of hands)box(chalk,u+k*3.367,y+17.183,z,.319,.546,13.911)
  }
}
