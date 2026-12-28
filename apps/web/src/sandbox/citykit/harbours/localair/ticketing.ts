import { type Yard, sides, ink, rib, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { passengerDesk } from './passengerDesk'
import { legend, pad, slab, weld } from '../../fabric/armour'
import { passengerCar, stationReturns } from '../../fitout/station'
import { branch, cyan, destination, placard } from './airType'
import { gateCase, standReader } from './gateCases'
import { dressing } from './dressing'
import { stationNumber } from '../rangespan/joinery'
import { inland } from '../reveal'
import { paint } from '../sill'
import { roomOffset, type LocalPad } from './locations'

const track=metal.turned(0x939b99)
const chalk=metal.ceramic(0xc7c5b8)
const shade=metal.elastic(0x242b2e)
const guide=metal.optic(0xa1e3d8)
const salt=metal.optic(0xe2eaea)
const tread=metal.grate(0x34393e)
const aid=metal.enamel(0x973328)
const gold=metal.stripe(0xc9ab68)

function firePoint(d:Yard,x:number,y:number,z:number){
  const {mid,fine,t,box}=d
  box(ink,x,y+1.78,z,2.49,3.66,.692,.132)
  box(aid,x,y+1.677,z+.332,2.377,3.234,.224,.098)
  box(d.fire,x,y+3.43,z+.374,1.96,.164,.319)
  if(!mid)return
  box(shade,x,y+1.583,z+.421,2.08,2.899,.152)
  for(const s of sides){
    const a=x+s*.52
    t.pipe(aid,[a,y+.357,z+.573],[a,y+1.909,z+.573],.303,fine?16:8)
    t.pipe(track,[a,y+1.87,z+.573],[a,y+2.171,z+.573],.307,fine?16:8,.132)
    box(zinc,a,y+2.205,z+.598,.417,.151,.173)
    box(chalk,a,y+1.426,z+.879,.348,.372,.068)
    if(fine){
      t.pipe(rib,[a,y+1.757,z+.569],[a,y+1.887,z+.569],.328,14)
      t.pipe(track,[a,y+2.159,z+.617],[a,y+2.159,z+.84],.102,12)
      t.pipe(chalk,[a,y+2.159,z+.833],[a,y+2.159,z+.866],.081,12)
      box(aid,a,y+1.477,z+.916,.283,.064,.026)
    }
  }
  legend(d,'FIRE',x,y+2.748,z+.51,1.49,.316,salt)
}

// All of the P1 vertical connections are on the rear wall. The face
// and a deliberate 2.2 m holding zone precede the transverse walk.
function elevator(d:Yard,x:number,y:number,e:number,i:number) {
  const {box,mid,fine}=d
  const z=e-48.932
  slab(d,[x,y+6.129,34.12,12.397,1.641],z-.914,z+.672,d.spine,.232)
  slab(d,[x,y+3.008,19.907,6.303,.611],z+.221,z+1.394,d.alum,.123)
  box(ink,x,y+3.178,z+1.346,18.673,5.933,.294)
  for(const s of [-1,0,1]){
    const q=x+5.493*s
    passengerCar(d,q,y+.041,z+1.479,(i+s)%2===0)
    box(d.hull,q,y+4.317,z+1.506,4.31,.765,.287)
    box(s===0?guide:d.light,q,y+4.352,z+1.656,3.228,.083,.117)
    if(mid){
      paint(d,gold,q,y+.091,z+2.415,3.281,.337)
      for(const k of sides){
        box(weld,q+k*2.063,y+1.796,z+1.48,.186,3.729,.463)
        if(fine)for(const h of [.44,1.12,2.829,3.611])
          d.t.pipe(track,[q+2.06*k,y+h,z+1.697],[q+2.06*k,y+h,z+1.751],.061,8)
      }
    }
  }
  stationReturns(d,x,y,z)
  gateCase(d,'P1',x,y,z)
  destination(d,'P1',x+13.25,y+2.641,z+.681,5.126,1.359)
  if(mid)placard(d,'LIFTS',x+13.248,y+1.499,z+.69,3.624,.742,cyan)
  firePoint(d,x-13.679,y,z+.826)
}

function doorBack(d:Yard,p:LocalPad,edge:number,i:number){
  const q=inland(d,p.x,edge-14.89),y=p.y
  const {mid,box}=q
  for(const s of sides){
    box(d.lip,s*7.948,y+5.81,.456,2.122,11.747,1.237,.247)
    box(ink,s*7.46,y+3.73,1.052,.628,7.555,.697)
    box(guide,s*7.413,y+3.67,1.423,.146,6.653,.176)
    if(mid){
      box(d.service,s*8.092,y+1.57,1.183,.886,3.22,.748,.137)
      box(d.fire,s*8.082,y+1.882,1.566,.65,.379,.104)
    }
    standReader(q,s*12.532,y,.014,p.id,p.occupied)
  }
  gateCase(q,p.id,0,y,0)
  if(mid){
    q.box(ink,-14.168,y+7.151,.081,4.979,4.621,.323,.115)
    stationNumber(q,i+1,-14.168,y+7.151,.242,3.041)
    placard(q,'AIR',14.195,y+7.242,.044,4.625,2.56)
  }
  // Side blades are readable along the concourse in both directions.
  for(const s of sides){
    const x=p.x+s*17.7
    d.box(ink,x,y+7.685,edge-17.614,1.227,14.152,4.262,.18)
    d.box(d.feature,x,y+8.418,edge-19.759,1.069,9.31,.318)
    d.box(salt,x,y+4.082,edge-19.935,.294,3.866,.167)
  }
}

/** Port and stand identities are readable from opposite directions.
 * P1 passengers leave by the front of the occupied storey, arriving
 * liftcraft passengers look straight at the bank that takes them down. */
export function gates(d:Yard,p:LocalPad,i:number,e:number){
  const {x,y}=p
  elevator(d,x,y,e,i)
  doorBack(d,p,e,i)
  branch(d,p,e)
  for(const s of sides){
    const q=x+s*29.6,z=e-48.94
    passengerDesk(d,q,y,z,i,s)
    pad(d,q,z+2.17,15.639,3.471,y-.281,y+1.223,.551,d.alum,.138)
    pad(d,q,z+2.17,15.736,3.496,y+1.138,y+1.33,.587,shade,.061)
  }
}

export function gateRooms(d:Yard,pads:LocalPad[],edge:number){
  const {x,y}=pads[1]
  // The two intervening bays have different functions. At the east
  // end a service desk can repair a bag, at the west a clean changing
  // lane runs through an independent decontamination chamber.
  const pitch=(pads[2].x-x)*.5
  for(const s of sides){
    const a=x+s*pitch,z=edge-48.939
    slab(d,[a,y+6.64,43.118,13.39,1.197],z-.889,z+.699,d.hull,.278)
    slab(d,[a,y+4.899,40.968,9.921,1.09],z+.181,z+1.219,d.service,.317)
    if(d.mid)for(let j=-2;j<=2;j++){
      const q=a+j*7.915
      slab(d,[q,y+6.368,7.618,5.21,.38],z+1.073,z+1.495,ink,.151)
      slab(d,[q,y+6.289,7.172,4.763,.318],z+1.423,z+1.608,d.glass,.082)
      d.box(d.lip,q,y+5.03,z+1.642,7.251,.143,.153)
    }
    dressing(d,a,y,z,s<0)
    const v=edge-roomOffset
    d.box(tread,a,y+.057,v,22.618,.056,3.799)
  }
}
