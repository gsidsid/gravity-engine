import { type Yard, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { cast, intake, jamb, lamp, pad, safety, slab, weld } from '../fabric/armour'
import { inland } from './reveal'
import { placard } from './carrierStop'

const anodised=metal.satin(0x676d68)
const padlock=metal.amber(0xad6c41)
const tail=metal.optic(0xe86a40)
const hatch=metal.grate(0x2e3537)

// The conveyor terminals have replaceable knuckle stops between the
// shoes. The tips remain below the sliding carriage's swept envelope.
function buffers(d:Yard,z:number){
  const {box,t,mid}=d
  for(const s of sides){
    const x=s>0?1967.94:1263.65
    box(d.service,x,202.393,z,9.977,2.226,26.737,mid?.322:0)
    for(const e of sides){
      const p=z+e*12.71
      box(rib,x,202.814,p,9.457,3.437,6.134,mid?.591:0)
      box(safety,x-s*4.919,203.382,p,2.274,2.881,5.692,mid?.401:0)
      box(ink,x-s*6.164,203.006,p,1.131,2.471,4.627)
      if(mid)for(const q of sides)
        t.pipe(zinc,[x-1,204.394,p+q*2.335],[x-1,204.938,p+q*2.335],.358,6)
    }
    box(ink,x,203.856,z,2.751,1.161,10.012)
    box(tail,x-s*1.342,203.818,z,.433,.639,8.327)
  }
}

// A rail-level transfer chamber, mounted on the north side of the road.
// The raised sill goes right up to the machine bed under the crew car.
// The front doors and service stair open on the protected walking route.
function crew(parent:Yard){
  const d=inland(parent,1415,-661)
  const {box,mid,fine}=d
  pad(d,0,-1.79,76.689,21.138,190.795,192.132,3.24,rib,.298)
  pad(d,0,-.17,74.312,17.799,191.891,202.836,3.861,d.spine,.367)
  pad(d,-2.81,.174,68.571,18.724,202.513,204.693,2.991,d.service,.382)
  slab(d,[-9.206,197.621,46.573,8.837,[.641,.641,2.122,2.122]],8.249,9.526,ink,.341)
  jamb(d,[-9.206,197.621,45.638,8.132,1.173],9.288,1.326,.699,weld)
  box(d.glass,-9.206,197.86,9.634,44.531,5.627,.792)
  for(let k=-2;k<=2;k++){
    const x=-9.206+k*8.717
    box(rib,x,197.541,10.19,.576,7.536,.832)
    if(mid)box(k%2?d.dim:lamp,x+3.63,199.644,10.111,.443,1.211,.192)
  }
  box(d.lip,-9.206,195.214,10.358,43.762,.691,1.281)
  box(cast,-9.206,202.481,9.801,48.03,1.007,2.966)
  box(d.light,-9.206,202.031,11.241,41.624,.316,.453)
  slab(d,[24,197.215,17.67,9.946,1.189],8.172,9.761,rib,.422)
  slab(d,[24,197.121,15.64,8.773,.739],9.657,10.017,ink)
  for(const s of sides){
    box(anodised,24+s*3.731,195.683,10.147,7.249,6.146,.612)
    box(d.glass,24+s*3.731,196.491,10.491,5.47,2.155,.362)
    if(mid)box(weld,24+s*.581,195.351,10.579,.316,3.532,.477)
  }
  box(ink,24,200.748,10.311,16.385,3.473,.853)
  placard(d,'CREW',24,200.741,10.763,14.177,2.836)
  // Four independently supported connection pads stop just below
  // the trailer. They sit under its sill, clear of the twin rails.
  for(let i=0;i<4;i++){
    const x=-25.38+i*16.913
    box(cast,x,196.494,-11.587,14.276,8.663,6.444,mid?.424:0)
    box(adaptor,x,201.228,-11.583,12.707,1.292,6.328)
    if(fine)for(const s of sides)
      box(zinc,x+s*4.493,201.97,-11.923,.793,.326,4.347)
  }
  if(mid) {
    for(let j=0;j<3;j++)
      box(d.lip,24,191.5+j*.238,12.431-j*.551,16.04-j*.217,.45+j*.563,1.551)
    for(const s of sides)box(lamp,24+s*7.746,192.899,11.037,.372,1.053,1.397)
    if(fine)for(let j=0;j<11;j++)box(hatch,j*5.84-32.63,204.704,2.26,5.15,.181,6.179)
  }
}
const adaptor=metal.enamel(0x546968)

// Freight side. A low exchange chest and three independent shutters
// line up with the service vehicle and its sealed bins opposite.
function handover(d:Yard){
  const {box,mid,fine}=d
  const x=1759
  pad(d,x,-724.645,149,21.176,190.815,193.726,3.4,rib,.417)
  pad(d,x,-727.412,146,17.688,193.477,201.171,2.77,cast,.614)
  pad(d,x,-728.07,128,15.277,200.842,203.594,3.6,d.lip,.687)
  for(let j=-1;j<=1;j++) {
    const q=x+j*42.63
    const load=j!==0
    slab(d,[q,197.274,38.766,7.728,.945],-718.83,-717.417,load?d.service:padlock,mid?.361:0)
    if(!load) {
      slab(d,[q,197.376,34.14,5.79,.785],-717.842,-716.994,ink)
      placard(d,'BAGGAGE',q,197.384,-716.97,30.547,4.771)
    }else{
      intake(d,q,197.331,-717.359,35.84,5.329,6)
    }
    box(d.spine,q,201.647,-718.523,40.067,1.747,5.876,mid?.257:0)
    box(j?d.dim:lamp,q,201.461,-715.474,35.77,.417,.698)
    if(mid) {
      for(const e of sides) {
        box(ink,q+e*19.717,196.836,-717.556,1.29,7.74,2.813)
        box(safety,q+e*19.717,194.483,-715.991,1.139,2.045,.835)
      }
      for(const e of sides) {
        const u=q+e*11.343
        box(adaptor,u,203.922,-728.6,19.823,1.12,9.692,.408)
        if(fine)for(let k=-2;k<=2;k++)box(weld,u+k*3.8,204.522,-728.563,2.847,.137,8.822)
      }
    }
  }
}

function carriage(d:Yard,x:number,z:number,head:boolean){
  const {box,mid,fine}=d
  const top=head?239:247
  pad(d,x-1.82,z,43.567,29.326,top-.111,top+.538,3.66,rib,mid?.116:0)
  if(head){
    pad(d,x+5,z,22.192,26.718,top+.307,top+4.317,2.942,d.service,.592)
    box(hatch,x+5,top+4.345,z,17.226,.538,19)
    if(mid)for(let k=-2;k<=2;k++)box(weld,x+5+k*3.21,top+4.681,z,1.313,.371,17)
  }else{
    box(hatch,x-1.821,top+.622,z,38.261,.247,22.163)
    if(mid)for(let i=-3;i<=3;i++)box(weld,x-1.821+5.685*i,top+.796,z,1.224,.251,23.131)
  }
  for(const s of sides) {
    const face=z+s*21.498
    box(ink,x,214.118,face,50.321,4.335,1.671)
    box(weld,x,215.745,face+s*.927,49.376,.781,.416)
    box(head?lamp:tail,x+21.673*s,213.847,face+s*.874,5.294,1,.281)
    if(mid)for(let j=-2;j<=2;j++){
      const u=x+j*8.419
      box(j===1?padlock:rib,u,213.649,face+s*.917,6.626,2.087,.434)
      if(fine)box(zinc,u,213.453,face+s*1.198,3.407,.432,.186)
    }
    // Each pull bar lands on the underframe of both adjacent cars.
    if(!head)box(anodised,x-33,208.28,z+s*7.381,4.31,1.92,4.465)
  }
}

export function sorting(d:Yard){
  crew(d)
  handover(d)
  for(const s of sides){
    const z=-692+66*s
    buffers(d,z)
    for(let j=0;j<(s>0?4:2);j++)carriage(d,(s>0?1413:1728)+66*j,z,j===0)
  }
}
