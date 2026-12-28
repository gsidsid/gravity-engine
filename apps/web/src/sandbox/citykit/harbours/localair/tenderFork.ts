import { type Yard, ink, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { cast, intake, pad, slab, up, weld } from '../../fabric/armour'
import { inland, returnWall } from '../reveal'
import { amber, hands, pearl } from './airType'
import type { LocalPad } from './locations'
import { alloy, boot, fore, pane, pipe, register, seal } from './tenderStock'
import { turbine } from './turbine'

const ochre=metal.enamel(0xbc8139),clay=metal.enamel(0x753621)
const charcoal=metal.carbon(0x343131),copper=metal.turned(0xa77248)

// The bow fan sits well below the aft pair. Its broad annular diffuser
// feeds the same service cartridge. Keep both landing beams outside the
// discharge circle, even at full compression of the equalising links.
function well(d:Yard,x:number,y:number,z:number){
  const {box,t,mid,fine}=d,n=fine?40:mid?28:16,h=y+.667
  t.pipe(seal,[x,h+3.319,z],[x,h+7.741,z],4.364,n)
  t.turn(clay,[x,h,z],[
    [3.232,3.827],[3.231,4.497],[3.919,5.185],[4.763,5.185],
    [4.895,5.053],[4.895,4.197],[3.232,3.827],
  ],n,up)
  t.turn(d.hull,[x,h,z],[
    [5.987,4.153],[5.986,4.667],[6.952,5.633],[7.809,5.633],
    [8.489,4.953],[8.489,4.519],[7.886,3.916],[7.443,3.912],[5.987,4.153],
  ],n,up)
  t.turn(alloy,[x,h,z],[
    [7.151,5.537],[7.15,5.711],[7.482,5.711],[7.482,5.524],[7.151,5.537],
  ],n,up)
  box(cast,x,h+5.343,z-4.519,4.496,3.077,1.944)
  turbine(d,x,h,z,1,1,5.416)
  // Corner links carry the duct into the fork at four hard points.
  for(const s of hands)for(const q of hands){
    const u=x+s*5.069,b=z+q*1.861
    box(charcoal,u,y+5.968,b,2.819,3.431,1.48,.19)
    box(ochre,u+s*.243,y+6.079,b,2.132,3.155,1.633,.111)
    t.pipe(boot,[u,y+5.267,b],[u+s*1.878,y+5.267,b],.598,mid?12:7)
    if(mid){
      t.pipe(alloy,[u+s*1.669,y+5.267,b],[u+s*2.358,y+5.267,b],.327,10)
      for(const k of hands)box(zinc,u+s*.411,y+5.914,b+k*.671,1.038,2.946,.192)
    }
  }
  if(!mid)return
  for(let i=0;i<16;i++){
    const a=(i+.5)*Math.PI/8,u=x+4.747*Math.sin(a),v=z+4.747*Math.cos(a)
    t.pipe(i%4===0?ochre:pipe,[u,h+8.384,v],[u,h+8.571,v],.153,8)
    if(fine)t.pipe(boot,[u,h+8.529,v],[u,h+8.593,v],.089,6)
  }
}

// An offset driving cab looks straight down the approach past the left
// edge of the thrust well. The dogleg joins the pressure vessel behind
// the fan and leaves the whole boarding lift and stair throat exposed.
function pilot(d:Yard,p:LocalPad){
  const {x,y,z}=p,{box,t,mid,fine}=d
  const a=x-9.507,v=z+16.841
  pad(d,x-6.74,z+5.42,8.72,4.218,y+5.179,y+9.759,.726,clay,.437)
  slab(d,[a,y+8.147,6.816,6.279,[1.326,.887,.679,1.133]],z+5.763,v,d.hull,.463)
  slab(d,[a,y+8.474,6.227,4.359,.679],v-.477,v+.278,boot,.182)
  pane(d,a-.548,y+8.506,v+.281,4.419,3.693,.457)
  pane(d,a+2.171,y+8.478,v+.279,.957,3.249,.214)
  pad(d,a,z+12.628,6.467,9.819,y+10.793,y+11.643,.797,clay,.251)
  box(charcoal,a,y+10.819,v+.259,6.327,.386,.958,.107)
  box(ochre,a,y+10.837,v+.687,5.727,.164,.197)
  register(d,p.id,a,y+5.814,v+.059,.844)
  const side=returnWall(d,a-3.408,z+11.267,-1)
  pane(side,2.661,y+8.512,.023,4.827,3.714,.569)
  pane(side,-1.206,y+8.384,.021,2.569,3.459,.297)
  intake(side,-3.994,y+7.761,.021,2.096,2.876,6)
  side.box(clay,-.189,y+6.038,.012,9.883,.439,.418)
  side.box(amber,2.89,y+6.031,.236,3.713,.151,.123)
  const back=inland(d,a,z+5.763)
  slab(back,[1.75,y+8.283,2.668,3.876,.416],-.437,.231,seal,.147)
  intake(back,1.751,y+8.716,.233,2.165,2.187,5)
  back.box(pearl,1.746,y+6.927,.217,1.858,.239,.224)
  for(const s of hands){
    const b=z+10.687+s*3.314
    box(scale,x-8.273,y+5.336,b,6.907,1.327,1.365,.231)
    t.beam(ochre,[x-5.834,y+3.33,b],[x-9.416,y+6.912,b],.773,.921)
    t.pipe(pipe,[x-6.012,y+3.975,b],[x-8.63,y+3.975,b],.334,mid?12:7)
    slab(d,[a+s*2.089,y+5.929,1.207,.648,.144],v-.212,v+.259,ink,.096)
    box(pearl,a+s*2.092,y+5.932,v+.261,.912,.261,.148)
    if(!mid)continue
    t.pipe(boot,[x-8.637,y+3.934,b],[x-8.637,y+5.536,b],.404,10)
    t.pipe(copper,[x-8.637,y+3.847,b],[x-8.637,y+4.367,b],.437,10)
    box(weld,a+s*1.883,y+11.606,z+10.908,.387,.27,5.194)
    if(fine)for(const k of hands)
      box(zinc,a+s*1.883,y+11.749,z+10.908+k*2.13,.596,.239,.723,.053)
  }
  if(mid){
    pad(d,a,z+10.913,3.379,4.133,y+11.551,y+11.889,.537,seal,.102)
    pad(d,a,z+10.915,2.988,3.733,y+11.813,y+12.044,.417,d.hull,.088)
    t.beam(weld,[a-2.409,y+7.049,v+.618],[a-.504,y+8.964,v+.618],.093,.109)
    box(boot,a-2.446,y+6.908,v+.472,.388,.529,.441,.092)
  }
}
const scale=metal.carbon(0x4d3f37)

// The shorter starboard tine carries a pair of cyclone separators and
// an abrasion-resistant intake. Their capped ends face the sun.
function separators(d:Yard,p:LocalPad){
  const {x,y,z}=p,{box,t,mid,fine}=d
  const u=x+8.249,b=z+13.217
  pad(d,x+6.571,z+5.093,6.915,4.359,y+4.583,y+8.158,.718,d.hull,.366)
  slab(d,[u,y+5.927,4.821,4.472,.766],z+5.154,b,scale,.187)
  slab(d,[u,y+5.667,4.357,3.179,.47],b-.486,b+.816,clay,.311)
  intake(d,u,y+5.877,b+.817,3.647,2.059,6,d.feature)
  box(amber,u,y+4.428,b+.737,2.673,.181,.32)
  for(const s of hands){
    const a=u+s*1.107
    t.turn(ochre,[a,y+8.318,z],[
      [5.217,0],[5.217,.697],[6.484,.963],[11.773,.963],[12.547,.642],
      [13.115,.642],[13.115,.31],[12.751,.269],[12.751,0],
    ],mid?16:10,fore)
    t.pipe(boot,[a,y+8.318,b-.416],[a,y+8.318,b-.054],.437,mid?14:8)
    if(mid){
      t.pipe(copper,[a,y+8.318,b-.183],[a,y+8.318,b+.079],.338,12)
      for(const q of hands){
        const c=z+9.07+q*1.891
        t.pipe(weld,[a,y+8.318,c-.156],[a,y+8.318,c+.156],1.063,fine?20:14)
        box(boot,a,y+9.319,c,.594,.203,.43)
      }
    }
  }
  const wall=returnWall(d,u+2.412,z+9.038)
  slab(wall,[0,y+5.914,6.189,2.784,.423],-.289,.186,d.hull,.131)
  wall.box(ink,0,y+5.946,.184,5.774,2.163,.138)
  if(mid)for(let j=-2;j<=2;j++){
    wall.box(scale,j*1.074,y+5.948,.261,.818,1.857,.301,.079)
    wall.box(j%2?alloy:ochre,j*1.074,y+6.496,.401,.653,.223,.109)
    if(fine)for(const s of hands)
      wall.box(pipe,j*1.074+s*.271,y+5.824,.416,.103,.93,.071)
  }
}

export function thrustFork(d:Yard,p:LocalPad){
  const {x,y,z}=p,{box,t,mid}=d
  // The axle caps seat on these cheeks. The transit tubes feeding the
  // bow pass outside the hot duct, behind removable armour strips.
  for(const s of hands){
    const a=x+s*6.434
    box(cast,x+s*5.681,y+3.571,z+8.493,3.847,1.073,4.914,.181)
    box(d.service,a,y+4.538,z+9.071,2.391,2.534,12.177,.311)
    box(d.hull,a,y+3.529,z+9.166,2.419,.811,11.486,.174)
    box(ochre,a,y+4.614,z+15.064,2.029,1.587,.507,.149)
    box(pearl,a,y+4.679,z+15.336,1.436,.264,.161)
    if(mid)for(const k of hands){
      const u=a+s*.549
      t.pipe(weld,[u,y+4.67+k*.376,z+14.883],[u,y+4.67+k*.376,z+15.429],.147,8)
    }
  }
  slab(d,[x,y+6.093,10.747,5.968,.873],z+4.851,z+5.538,clay,.226)
  intake(d,x,y+8.204,z+5.539,5.462,1.308,5)
  well(d,x,y,z+11.919)
  pilot(d,p)
  separators(d,p)
}
