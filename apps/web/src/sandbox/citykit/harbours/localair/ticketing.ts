import type { CityAsset } from '../../asset'
import { type Yard, sides, ink, rib, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { label } from '../../../port/legends'
import { intake, jamb, legend, pad, slab, weld } from '../../fabric/armour'
import { furniture } from '../../furniture'
import { kiosks } from '../../foundry/kiosks'
import { board, lift, wayfinding } from '../../interline/portalFixtures'
import { stationFrame } from '../expressway'
import { stationNumber } from '../rangespan/joinery'
import { inland } from '../reveal'
import { paint } from '../sill'
import type { LocalPad } from './locations'

const track=metal.turned(0x939b99)
const chalk=metal.ceramic(0xc7c5b8)
const shade=metal.elastic(0x242b2e)
const guide=metal.optic(0xa1e3d8)
const salt=metal.optic(0xe2eaea)
const focus=metal.optic(0xf3c88a)
const tread=metal.grate(0x34393e)
const aid=metal.enamel(0x973328)
const gold=metal.stripe(0xc9ab68)

// Reset round-stock origins as well as vertices. A floor-mounted
// catalogue assembly has its own metre frame inside the larger drawing.
function seat(d:Yard,item:CityAsset,x:number,y:number,z:number){
  const t=d.t,start=t.rounds.length
  item.draw(stationFrame(d.g,x,y,z),d.theme,d.fine)
  for(let i=start;i<t.rounds.length;i++){
    const p=t.rounds[i].at
    t.rounds[i].at=[p[0]+x,p[1]+y,p[2]+z]
  }
}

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
    lift(d,q,y+.041,z+1.479,(i+s)%2===0)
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
  box(d.service,x,y+5.36,z+1.897,21.64,1.272,3.992,.174)
  box(ink,x,y+4.752,z+2.91,19.414,.193,1.177)
  for(const s of sides)box(salt,x+s*4.956,y+4.627,z+2.923,9.256,.142,.33)
  board(d,'P1  METRO',x,y+7.669,z+.78,16.829,2.147)
  wayfinding(d,x+13.08,y+4.718,z+.682,label.lift,4.455)
  firePoint(d,x-13.679,y,z+.826)
  if(d.mid){
    for(const s of sides)intake(d,x+s*12.81,y+7.32,z+.759,4.437,1.99,5)
    for(let j=-4;j<=4;j++)box(d.lip,x+j*3.023,y+10.52,z+.668,2.781,1.949,.319)
  }
}

function doorBack(d:Yard,p:LocalPad,edge:number,i:number){
  const q=inland(d,p.x,edge-14.89),y=p.y
  const {mid,box}=q
  for(const s of sides){
    box(d.lip,s*7.948,y+5.81,.456,2.216,11.747,1.237,.247)
    box(ink,s*7.46,y+3.73,1.052,.628,7.555,.697)
    box(guide,s*7.413,y+3.67,1.423,.146,6.653,.176)
    if(mid){
      box(d.service,s*8.092,y+1.57,1.183,.886,3.22,.748,.137)
      box(d.fire,s*8.082,y+1.882,1.566,.65,.379,.104)
      wayfinding(q,s*11.85,y+3.222,.013,label.transit,4.593)
    }
  }
  box(d.hull,0,y+9.076,.34,18.619,3.477,1.919,.284)
  board(q,'STAND '+p.id,0,y+9.01,1.409,15.436,2.057)
  if(mid)stationNumber(q,i+1,-11.84,y+7.151,.16,3.367)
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
  for(const s of sides){
    const q=x+s*29.6,z=e-48.94
    slab(d,[q,y+6.418,22.647,13.103,1.537],z-.808,z+.465,rib,.237)
    slab(d,[q,y+7.942,20.678,7.084,1.784],z+.151,z+.603,ink,.188)
    jamb(d,[q,y+7.942,20.142,6.761,1.639],z+.523,.46,.383,d.alum)
    const text=i===0?'BAG DROP':i===1?'AIR TAXI':'SERVICES'
    legend(d,text,q,y+8.262,z+.617,13.577,1.487,d.dry?focus:guide)
    d.box(s>0?d.light:d.fire,q,y+6.174,z+.612,10.854,.208,.144)
    pad(d,q,z+2.17,15.639,3.471,y-.281,y+1.223,.551,d.alum,.138)
    pad(d,q,z+2.17,15.736,3.496,y+1.138,y+1.33,.587,shade,.061)
    if(!d.mid)continue
    for(let k=-1;k<=1;k++){
      const a=q+k*4.778
      d.box(d.service,a,y+1.857,z+1.63,1.31,1.163,.588,.133)
      d.box(ink,a,y+2.269,z+1.856,1.607,1.014,.352,.088)
      d.box(d.sheen,a,y+2.283,z+2.024,1.392,.84,.111)
      if(d.fine){
        for(let j=-1;j<=2;j++)d.box(j===1?salt:zinc,a-.087,y+2.17+j*.148,z+2.087,.937,.049,.047)
        d.box(guide,a-.26,y+1.31,z+2.914,.948,.051,.416)
      }
    }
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
    board(d,s<0?'CLEAN BAY':'BAG REPAIR',a,y+10.703,z+.769,18.126,1.883)
    const v=edge-44.585
    d.box(tread,a,y+.057,v,22.618,.056,4.096)
    if(d.mid){
      seat(d,kiosks[s<0?1:0],a,y+.085,v)
      for(const hand of sides)seat(d,furniture[0],a+hand*6.828,y+.085,v)
    }else{
      d.box(d.hull,a,y+1.261,v,2.448,2.42,1.917,.235)
      for(const hand of sides)d.box(d.lip,a+hand*6.828,y+.526,v,1.102,.919,.841,.128)
    }
  }
}
