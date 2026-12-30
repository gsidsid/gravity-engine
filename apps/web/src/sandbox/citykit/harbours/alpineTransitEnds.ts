import { type Yard, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { cast, intake, jamb, lamp, safety, slab, weld } from '../fabric/armour'
import { returnWall } from './reveal'

const band=metal.enamel(0x3b5858)
const pilot=metal.optic(0xffdf99)
const returnLight=metal.optic(0xd65832)
const bronze=metal.turned(0xa17b55)

// The end of the underframe lies 2 m out from the end of the saloon.
// A stowed knuckle has just 1 m of additional throw inside the gauge.
// The pair of resilient pads are visibly separate from the centre jaw.
function coupling(d:Yard){
  const {box,t,mid,fine}=d
  slab(d,[0,207.266,30.11,4.177,.869],1.738,2.384,cast,.164)
  t.pipe(weld,[0,207.429,2.117],[0,207.429,2.607],1.661,mid?12:8)
  box(ink,0,207.484,2.592,2.328,1.692,.547)
  for(const s of sides){
    box(bronze,s*.844,207.416+s*.224,2.827,.712,1.049,.179)
    const q=11.537*s
    box(weld,q,207.479,2.414,6.132,3.628,.427)
    box(ink,q,207.536,2.693,5.473,2.713,.463)
    if(!mid)continue
    box(rib,s*5.74,207.241,2.313,2.717,3.631,.614)
    box(safety,s*5.74,207.197,2.63,1.948,1.113,.361)
    if(fine)for(let k=-1;k<=1;k++)
      box(cast,q+k*1.446,207.479,2.931,.721,1.984,.096)
  }
}

function markers(d:Yard,forward:boolean) {
  const {box,mid,fine,g}=d
  const lens=forward?pilot:returnLight
  for(const s of sides){
    const u=s*11.836
    slab(d,[u,219.248,7.441,5.764,1.141],.348,1.859,rib,mid?.497:0)
    box(ink,u,219.862,1.861,6.133,2.981,.73)
    box(lens,u,220.371,2.273,5.528,.978,.387)
    box(forward?d.dim:lamp,u+s*1.206,219.055,2.18,2.727,.414,.373)
    g.lamp([u,220.39,2.472],lens[0],1.384)
    if(!mid)continue
    box(weld,u,218.101,2.292,6.262,.681,1.031)
    box(safety,u-s*1.44,217.031,1.857,3.813,.893,.441)
    if(fine)for(const e of sides)
      box(zinc,u+2.244*e,218.117,2.789,.236,.348,.129)
  }
}

// The cab transom is a continuous sight line interrupted only by the
// centre casting. Its two inner panes have the same one-storey datum.
function cab(d:Yard) {
  const {box,mid,fine}=d
  slab(d,[0,224.378,32.768,20.013,[2.811,2.811,2.061,2.061]],-.534,.829,band,.247)
  jamb(d,[0,228.21,30.718,10.241,[1.374,1.374,2.766,2.766]],.593,1.978,1.531,cast)
  slab(d,[0,228.137,28.735,8.437,1.439],.479,1.118,ink)
  for(const s of sides) {
    const l=s<0?-12.913:.42,r=s<0?-.42:12.913
    d.g.sheet(tile.ribbon,0x3b5861,
      [[l,231.197,1.282],[r,231.197,1.282],[r,225.143,1.282],[l,225.143,1.282]],[0,0,1])
    if(mid) {
      box(ink,s*7.671,228.19,1.423,.463,6.992,.937)
      box(d.lip,s*7.702,229.016,1.89,.313,4.586,.216)
    }
  }
  box(weld,0,228.17,1.707,1.265,8.187,1.371)
  box(ink,0,228.258,2.371,.646,6.778,.273)
  box(rib,0,233.719,1.163,26.685,1.09,3.084)
  box(bronze,0,233.844,2.64,24.373,.362,.37)
  box(cast,0,222.761,1.366,29.742,1.153,2.715)
  slab(d,[0,218.734,13.087,6.284,1.244],.434,1.715,ink)
  intake(d,0,218.811,1.784,11.519,5.193,5)
  if(fine)for(const s of sides){
    box(rib,s*8.455,225.282,1.443,6.636,.39,.785)
    box(zinc,s*10.327,225.392,1.846,1.164,.437,.275)
  }
}

// The return end opens for maintenance. The deep guide plates align
// with a sliding shutter and a pair of solid end clamps below the sill.
function recovery(d:Yard,refrigerated:boolean){
  const {box,mid,fine}=d
  slab(d,[0,228.482,33.941,27.839,3.342],-.862,.746,rib,.272)
  jamb(d,[0,231.583,30.672,16.374,[1.823,1.823,3.257,3.257]],.531,1.711,2.075,band)
  if(refrigerated) {
    intake(d,0,231.53,.845,26.623,12.917,9,cast)
  } else {
    const n=mid?6:3,p=12/n
    for(let i=0;i<n;i++)
      box(i===n-2?band:weld,0,225.529+(i+.5)*p,1.011,26.736,p-.153,1.08)
  }
  for(const s of sides){
    box(ink,4.076*s,219.067,1.115,6.727,6.118,1.433)
    box(weld,4.118*s,219.761,1.844,4.411,3.94,.713)
    if(!mid)continue
    box(rib,s*9.113,231.529,1.984,1.404,15.512,1.504)
    if(fine)for(const k of sides)
      box(safety,s*9.112,231.411+k*6.218,2.712,1.924,1.831,.378)
  }
}

// Exposed car ends only. Keep the coupled gaps and the old swept
// reservation intact. The close limit is the second cab at x=1695.
export function trainEnds(d:Yard){
  for(const [first,last,z] of [[1413,1611,-626],[1728,1794,-758]]) {
    const f=returnWall(d,first-30,z,-1),r=returnWall(d,last+30,z)
    cab(f)
    recovery(r,z===-758)
    markers(f,true)
    markers(r,false)
    coupling(f)
    coupling(r)
  }
}
