import { metal } from '../../port/metalwork'
import { type Coating, type V } from '../../vessel/geometry'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { cast, dark, gun, mix, shade, steel, top } from '../mobility/machining.ts'
import { bleed, fretting, rand } from '../mobility/yardwear.ts'
import { slab } from './fabrication.ts'

export const street=.048, upper=5.248, soffit=4.648
export const shoes:[string,number,number][]=[
  ['hanger-a',-2.336,2.27],['hanger-b',-.264,2.27],
  ['hanger-c',.264,2.27],['hanger-d',2.336,2.27],
  ['worklight-west',-3.929,1.761],['worklight-east',3.929,1.761],
]

const shingle=metal.grit(0x525451), aggregate=metal.grit(0x776452)
const ballast=metal.grit(0x4c5052), stone=metal.grit(0x73766c)
const plank=metal.grit(0x654e38), deadOak=metal.grit(0x39332b)
const cement=metal.grit(0x676765), ceramic=metal.ceramic(0x7e8a8c)
const bluestone=metal.grit(0x374555), striped=metal.satin(0x946140)
const flush=metal.satin(0x807354), spine=metal.enamel(0x334444)
export const railIron=metal.carbon(0x3e423e)
export const joint=metal.satin(0x674031)
export const zinc=metal.satin(0x788683)

function treads(a:Yard,grade:number,bed:Coating) {
  const {g,fine,ice,dust}=a
  const wide=grade===street?10.796:10.6
  const roll=rand(grade===street?7885:57265)
  // The large castings under the tenants have flush, unbroken seats. Dry
  // joints fall outside the leased area. The foundations have no toe cap
  // or studs for a tenant to balance on instead of sitting flat.
  const p=grade-.012
  const course=(start:number,end:number,m:Coating,n=1,gap=.005)=>{
    for(let i=0;i<n;i++){
      const w=wide/n
      const x=(i-(n-1)/2)*w
      g.box(i%2||n===1?m:mix(m,cast,.096),[x,p,(start+end)/2],[w-(n>1?gap:0),.024,end-start])
    }
  }
  course(-4.184,-3.421,cast,7)
  const rear=-3.41
  if(grade===street){
    course(rear,1.166,bed)
    course(1.176,1.919,ice?ceramic:dust?cement:shingle,4)
  }else course(rear,1.919,bed)
  // Drain slots at the heel of the passing lane. Ice has a covered glycol
  // strip instead. Brass cap and stainless seals both stay at tread height.
  if(ice) {
    course(1.927,2.008,bluestone,6)
    course(1.92,1.926,gun,6)
  } else {
    course(1.929,1.949,dust?joint:steel)
    course(1.989,2.01,dust?joint:steel)
    if(fine)for(let i=0;i<73;i++){
      g.box(shade,[wide*(i-36)/73,p-.002,1.969],[.032,.021,.047])
    }
  }
  const rearWalk=2.015, frontWalk=3.707
  const bands=ice?3:dust?2:grade===street?3:10
  const count=ice?6:dust?7:grade===street?9:3
  const dz=(frontWalk-rearWalk)/bands
  for(let j=0;j<bands;j++) {
    const z=rearWalk+(j+.5)*dz
    const offset=j%2===1?.49:0, span=wide/count
    for(let i=0;i<count+(offset?1:0);i++) {
      const l=-wide/2+Math.max(i-offset,0)*span
      const r=-wide/2+Math.min(i+1-offset,count)*span
      const x=(l+r)/2
      const timber=!ice&&!dust&&grade===upper
      const tint=ice?mix(bluestone,ceramic,.36+.18*roll()):
        dust?mix(aggregate,shingle,.21+.31*roll()):timber?mix(plank,deadOak,.04+.52*roll()):mix(stone,shingle,.32+.43*roll())
      if(!fine&&timber) {
        g.box(tint,[x,p,z],[r-l-.008,.024,dz-.006])
        continue
      }
      slab(g,tint,[x,p,z],r-l-.006,.024,dz-.005,ice?.042:dust?.021:timber?.012:.026)
      if(fine) {
        if(timber) {
          for(const s of pair)g.box(railIron,[x+s*((r-l)/2-.056),grade-.004,z+.028*s],[.014,.009,.011])
        }
        if(roll()<.74)fretting(a,[x,grade,z-.22*dz],top,(r-l)*.77,dz*.11,timber?9:5,1592+j*117+i)
      }
    }
  }
  course(3.716,3.779,ice?steel:dust?striped:flush,6)
  if(grade===upper)course(3.787,4.188,cast,7)
  else{
    for(const s of pair)
      g.box(cement,[5.046*s,p,3.988],[.704,.024,.412])
    // The accessible apron feathers into the road. A small toe remains
    // so the sweep ends in a vertical closure rather than degenerate faces.
    g.loft(ice?steel:dust?aggregate:shingle,[[3.789,4.69,.024,0,0,.024],[4.2,4.69,.001,0,0,.001]],
      [0,0,0],nose)
    if(fine) {
      for(const x of [-3.624,-1.872,1.844,3.689])
        g.beam(steel,[x,.045,3.805],[x,.003,4.185],.004,.033)
    }
  }
}

function underdeck(a:Yard) {
  const {g,fine,dust,ice}=a
  // Open centre between flanges. The two lighting slings use the shallower
  // web to the rear, independent of the parcel tracks' loaded hangers.
  for(const [i,z] of [-3.842,-2.01,.237,1.761,2.27,3.946].entries()) {
    const rim=i===4?.32:i===3?.232:.288
    g.box(dust?joint:ice?cast:railIron,[0,4.854,z],[10.436,.21,rim*.291])
    g.box(dust?steel:ice?bluestone:spine,[0,4.76,z],[10.462,.039,rim])
    if(!fine)continue
    for(let k=-4;k<=4;k++){
      const x=k*1.12
      g.box(steel,[x+.0075*i,4.86,z],[.023,.185,rim*.86],.004)
    }
    if(i===0||i===5)for(let k=-9;k<=9;k++){
      const x=k*.523
      g.beam(ice?steel:joint,[x-.251,4.775,z+.056],[x+.256,4.949,z+.056],.038,.027)
    }
  }
  for(const [,x,z] of shoes) {
    const foot=z===2.27?.498:.784
    slab(g,ice?ceramic:dust?striped:zinc,[x,4.703,z],foot,.11,z===2.27?.484:.539,.035)
    if(!fine)continue
    for(const s of pair)for(const d of pair){
      const p:V=[x+s*(foot/2-.036),4.738,z+d*.123]
      g.pipe(steel,p,[p[0],4.781,p[2]],.022,6)
    }
  }
  // Cross members carry the long deep deck units between the main webs.
  for(let i=-3;i<=3;i++) {
    const x=i*1.385
    g.box(ice?cast:gun,[x,4.901,0],[.133,.095,8.018])
    if(fine) {
      const z=i%2?.96:-.728
      g.box(railIron,[x,4.848,z],[.164,.028,1.261])
      g.box(ice?a.m.signal:a.m.glow,[x,4.828,z],[.058,.024,1.188],.006)
    }
  }
}

export function platform(a:Yard) {
  const {g,ice,dust}=a
  // Foundation under tenant floor and two full-depth returns at the
  // pilasters. No coplanar top surfaces hidden in an adjoining course.
  g.box(dark,[0,.012,-.206],[10.8,.024,7.966])
  for(const s of pair) {
    g.box(gun,[s*5.047,.012,3.987],[.706,.024,.42])
    g.box(ice?zinc:dust?joint:railIron,[s*5.35,5.098,0],[.10,.30,8.362])
  }
  treads(a,street,ice?ballast:dust?aggregate:cement)
  g.box(dust?cement:ice?gun:railIron,[0,5.081,-.011],[10.6,.286,8.374])
  treads(a,upper,ice?bluestone:dust?shingle:ballast)
  underdeck(a)
  for(const x of [-4.716,-1.844,1.336,4.651])
    bleed(a,[x,5.217,4.176],nose,.25,.11,Math.round(95*x))
}
