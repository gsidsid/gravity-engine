import { core,web } from '../../headhouses/section'
import { tile } from '../../port/kit'
import { facade } from '../../port/fabrication'
import { label } from '../../port/legends'
import { gland } from '../../port/metalwork'
import { type V } from '../../vessel/geometry'
import { type Wing, sides, hall, entry, girder, glow, idPlate, rail, steel, alloy, lining, seal, zinc } from './shop'

// These are the actual stop schedules for the berths. Numbers are in
// pairs so the traveller can see which side of the lift lobby to take.
const openings=[
  [true,true,false,true], [false,true], [true,false,true],
  [true,false,true,true], [false,true], [true,false],
]

function hoist(b:Wing,x:number,w:number,y:number,z:number) {
  const {g,detail,trim,frame,shell}=b
  const t=g.g
  const low=y-9.2
  if(!detail){
    t.beam(frame,[x-w,y,z],[x+w,y,z],3.4,4.16)
    t.box(trim,[x,y-2.25,z],[10.8,3.3,7.16])
    for(const k of sides)t.beam(steel,[x+3.2*k,y-3,z],[x+3.2*k,low,z],.41,.48)
    t.beam(shell,[x-5.1,low,z],[x+5.1,low,z],1.32,2.43)
    glow(b,x,low,z+1.278,5.88,.34)
    return
  }
  for(const k of sides){
    const px=x+k*3.26
    t.pipe(seal,[px,y-2,z-4.1],[px,y-2,z+4.1],1.76,16)
    t.pipe(alloy,[px,y-2,z+3.95],[px,y-2,z+4.35],1.44,16)
    t.box(frame,[px,low-.27,z],[2.15,2.17,2.72],.26)
  }
  for(const k of sides)t.beam(zinc,[x-w,y+1.48,z+1.47*k],[x+w,y+1.48,z+1.47*k],.76,.62)
}

function shutter(b:Wing,x:number,y:number,z:number,w:number,open:boolean){
  const {g,frame,dark,flank,detail}=b
  const lo=open?y-6:1.62
  if(!detail) {
    g.g.box(dark,[x,(lo+y)/2,z],[w,y-lo,2.61])
    const n=Math.ceil(w/31)
    for(let i=0;i<n;i++){
      const u=w/n
      facade(g,tile.shutter,[x-w*.5+(i+.5)*u,(lo+y)/2,z+1.37],u-.38,y-lo-.47,'z',1,0xb9b3a6)
    }
    g.g.beam(flank,[x-w/2,lo,z],[x+w/2,lo,z],.87,3.51)
  } else {
    for(const k of sides){
      const px=x+(w/2-.65)*k
      g.g.beam(frame,[px,.9,z+1.52],[px,y+2,z+1.52],1.47,1.92,.23)
      g.g.pipe(alloy,[px,1.1,z+2.32],[px,y,z+2.32],.35,8)
    }
    const count=Math.ceil((y-lo)/3.7)
    for(let i=0;i<count;i++){
      const h=lo+(y-lo)*(i+.5)/count
      g.g.beam(frame,[x-w*.5,h,z+1.38],[x+w*.5,h,z+1.38],.19,.38)
    }
  }
}

// Cargo girders carry the bridge cranes over deep open slips. Where a
// shutter is up the parked leaf is visible in the head, with real floor,
// far wall, lights, column returns and an overhead travelling block behind.
export function berths(b:Wing){
  const {g,site,detail,u,v,h,frame,shell,trim,oxide,flank,dark,cold,dry}=b
  const wide=site===0||site===3
  const schedules=openings[site],n=schedules.length
  const outer=u-17.4
  const pitch=2*outer/n
  const eave=h-(wide?23.4:site===2?22.1:15.5)
  const door=v-26
  const heel=-v+27
  const access=Math.floor(n/2)
  const pos=(i:number)=>i*pitch-outer
  // Material handling and inspection run along the back of the sheds.
  hall(b,0,-v+14,u-4,14,0,eave+4.3,dark,tile.vent)
  if(!detail){
    core(g,0,-1,[
      [eave,u-4,v-6,8,dark],[eave+3.3,u,v-1,10,frame],
      [eave+5.17,u,v-1,10,shell],[eave+6.2,u-6,v-8,7,trim],
    ])
    g.g.beam(oxide,[-outer,eave+2.67,v-1.74],[outer,eave+2.67,v-1.74],2.57,3.48)
  }
  const front:V=[-outer,eave+4,v-6]
  girder(b,front,[outer,front[1],front[2]],[0,5.71,0],Math.ceil(outer/19),1.17,oxide)

  for(let j=0;j<=n;j++){
    const x=pos(j)
    const shoe=j===access?14.4:8.3
    if(!detail){
      web(g,frame,x,shoe*2,[
        [0,heel-5],[0,door+4],[eave+2,door+8],[eave+2,heel-5],
      ])
      for(const k of sides){
        const px=x+k*(shoe-1.64)
        web(g,k>0?shell:flank,px,3.94,[
          [0,door+1],[0,door+9],[eave-1,door+19],[eave+1,door+5],
        ])
        g.g.beam(trim,[px,1.1,door+5],[px,eave,door+13],1.76,2.23)
      }
      g.g.box(oxide,[x,eave-3.1,v-12.2],[shoe*2+3,8.1,9.2])
      const code=j<2?'A':j<4?'B':'C'
      idPlate(b,x,eave-3.1,v-7.52,code+(j%2+1),4.64)
      glow(b,x,eave-6.48,v-7.53,shoe*.94,.36)
    }else{
      for(const k of sides) {
        const px=x+k*(shoe-2.4)
        const p:V=[px,.42,door+8],q:V=[px,eave-2,door+15]
        g.g.pipe(zinc,p,q,.68,9)
        gland(g.g,[px,(p[1]+q[1])/2,door+11.5],[0,eave-2.42,7],.68,9)
      }
    }
    if(j===access)entry(b,x,door+4,label.cargo)
    if(j===n)continue
    const cx=x+pitch*.5
    const half=pitch*.5-8.2
    const workZ=site===3?-8:4
    const open=schedules[j]
    if(!detail){
      core(g,cx,3,[
        [0,half+1.32,v-22,6,lining],[1.47,half,v-22,5,b.rib],
      ])
      for(const k of sides){
        const railX=cx+k*(half-9)
        g.g.beam(zinc,[railX,1.74,heel],[railX,1.74,door+7],.67,1.43)
        const hanger=cx+k*(half-15)
        g.g.beam(frame,[hanger,eave-1.46,heel],[hanger,eave-1.46,door+2],4.12,3.97)
        glow(b,hanger,eave-2.1,door+4.1,2.35,.67)
      }
      facade(g,tile.hangar,[cx,eave*.49,heel+1.12],Math.min(half*1.3,67),Math.min(17,eave*.61),'z',1)
    }else{
      rail(b,[cx-half+2,1.42,2],[cx-half+2,1.42,door+9])
      for(const k of sides){
        const px=cx+k*(half-15)
        for(let m=0;m<6;m++){
          const zz=heel+8+(door-heel-14)*m/5
          g.g.box(frame,[px,eave-3.33,zz],[3.77,.97,8.71],.18)
          g.g.box(b.light,[px,eave-3.8,zz],[2.89,.13,7.93])
        }
      }
    }
    threshold(b,cx,half,v-19,open)
    shutter(b,cx,eave+.63,door,half*2.01,open)
    if(open)hoist(b,cx,half-15,eave-3.12,workZ)
  }
  // North Channel uses paired long deckhouses; the East Slip has one
  // continuous assurance gallery. The smaller ports use a centre cabin.
  const control=site===0?2:1
  for(let j=0;j<control;j++){
    const x=control===1?0:(j-.5)*u
    const w=control===1?u-(site===3?24:35):u*.5-22
    const f=site===2?.61:site===3?.24:.42
    const d=v*f,z=site===2?0:-v*.2
    hall(b,x,z,w,d,eave+5.72,h-2.78,oxide,tile.ribbon)
    if(!detail){
      core(g,x,z,[
        [h-3.1,w,d,5,b.dark],[h-1.8,w+4.5,d+5,7,cold?b.rib:shell],[h,w+3.8,d+4.7,7,frame],
      ])
      const count=Math.ceil(w/(dry?18:33))
      for(let k=0;k<count;k++){
        const a=x+(2*(k+.5)/count-1)*(w-9)
        g.g.beam(trim,[a,eave+5.4,z+d-1],[a+3,h-1.54,z+d+3],1.23,2.31)
      }
    }else{
      rail(b,[x-w+8,eave+6.17,z+d+8],[x+w-8,eave+6.17,z+d+8])
    }
  }
}

// A 1 in 12 loading ramp covers the last 18 m of the plot. Nothing
// projects across the apron. The little rail pockets receive a fully
// retracted coupling sled at either side of the traveller.
function threshold(b:Wing,x:number,w:number,z:number,open:boolean){
  const {g,detail,frame,trim,dark}=b
  const t=g.g
  const bay=w-10.8
  if(!detail){
    web(g,b.rib,x,bay*2,[[0,z],[0,z+18.9],[.06,z+18.9],[1.47,z+.62],[1.47,z]])
    for(const k of sides) {
      const a=x+k*(bay+3.44)
      web(g,frame,a,6.86,[[0,z-2],[0,z+18.38],[.32,z+18.38],[2.16,z+3],[2.16,z-2]])
      t.beam(trim,[a,2.15,z+2],[a,.35,z+18],.39,2.18)
      const px=x+k*(bay-4)
      t.box(dark,[px,1.06,z+7.44],[1.54,.27,1.06])
      t.box(b.light,[px,1.171,z+7.44],[1.21,.18,.89])
      // A pair of boots clamp each stored sling outboard of the lanes.
      const railX=x+k*(w-9)
      t.box(steel,[railX,2.36,z-4.67],[4.12,2.1,7.13])
      t.pipe(zinc,[railX-2.34,3.41,z-4.67],[railX+2.34,3.41,z-4.67],1.04,8)
      if(open) {
        t.beam(trim,[railX,3.61,z-4.54],[railX,4.27,z-1.53],.83,1.68)
        t.pipe(seal,[railX-1.39,4.12,z-1.54],[railX+1.39,4.12,z-1.54],.93,8)
      }
    }
    return
  }
  for(const k of sides) {
    const a=x+k*(bay-4)
    for(let j=0;j<6;j++){
      const off=1.26+j*2.81
      const y=1.47-(off-.62)*(1.41/18.28)
      t.beam(lining,[a-k*3.6,y,off+z],[a+k*3.6,y,off+z],.059,.19)
    }
    const px=x+k*(w-9)
    for(const s of sides)t.pipe(alloy,[px+2.18*s,3.41,z-4.67],[px+2.68*s,3.41,z-4.67],.77,12)
  }
}
