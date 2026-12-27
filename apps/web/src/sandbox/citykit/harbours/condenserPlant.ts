import { type Yard, sides, ink, zinc } from '../../urban/admiralty/works'
import { type Span, lip, cover } from './condenserSteel'
import { basalt, marine, nickel, cold, sodium, rescue } from '../summits/section'
import { weld } from '../fabric/armour'

// Separate pipe runs stop on either side of the thrust blocks, never
// passing through them. The second lane terminates at the western pier.
function runs({id,v}:Span,s:number):[number,number][] {
  const a=lip+58,b=v-108
  if(id===1&&s===1)return [[a,-552],[-358,b]]
  return [[a,id===2&&s<0?-351:b]]
}

// Depth below flange and tube radius. High flow on the heavy lift,
// independent supply and scavenge lines for the service dock.
const circuits=[
  [[10.278,4.104],[23.548,5.746],[36.982,4.243]],
  [[13.899,7.947],[33.2,6.92]],
  [[11.417,5.314],[26.288,4.481]]
]

// A bearing yoke passes behind the pipes and picks up the side rail.
// The drain line runs down the joint between the two folded returns.
function yoke(d:Yard,b:Span,s:number,a:number,z:number,end:boolean) {
  const {low,base,id}=b
  const {mid,fine,box,t}=d
  const h=low-base-11.318,y=low-h*.5+.519
  box(marine,a-s*16.447,y,z,28.92,h,end?20.612:10.913)
  cover(d,s,a,y-2.831,z,end?22.718:13.855,h-1.128,5.288,-19.481,-.82,end?basalt:d.spine)
  const r=low-24.859
  box(ink,a-s*.881,r,z,1.216,29.927,end?13.72:5.736)
  box(end?sodium:cold,a-s*.347,r,z,.643,end?17.842:10.116,end?4.467:2.313)
  box(nickel,a-s*12.38,base+16.477,z,23.936,12.78,end?27.87:17.453)
  if(!mid)return
  for(const e of sides) {
    const p=z+e*(end?8.691:4.748)
    box(weld,a-s*1.683,y-3.574,p,3.197,h-18.903,1.845)
    if(fine)for(const j of sides)t.pipe(zinc,[a-s*1.342,y+j*h*.266,p],
      [a-s*.078,y+j*h*.266,p],.683,7)
    if(!end)continue
    const q=z+e*8.297
    box(id===1?rescue:nickel,a-s*.513,base+17.687,q,.888,4.713,5.661)
  }
}

// A pair of insulated bottles in the short lane. They connect upward
// into the collector, and drain through a clamped valve at the foot.
function separator(d:Yard,base:number,a:number,z:number,s:number) {
  const {t,box,fine,mid}=d,n=fine?14:mid?10:8
  const x=a-s*12.184
  box(marine,a-s*16.436,base+21.134,z,27.417,9.363,49.872)
  for(const e of sides){
    const q=z+e*11.296
    t.pipe(e===1?nickel:basalt,[x,base+23.321,q],[x,base+54.493,q],9.818,n)
    t.pipe(weld,[x,base+53.119,q],[x,base+62.522,q],9.183,n,4.514)
    t.pipe(marine,[x,base+59.391,q],[x,base+76.23,q],3.421,n)
    if(!mid)continue
    for(const h of [28.977,50.664]) {
      t.pipe(h>30?rescue:d.lip,[x,base+h,q],[x,base+h+2.426,q],10.45,n)
      if(fine)t.pipe(zinc,[x,base+h+.847,q],[x,base+h+1.551,q],10.897,n)
    }
  }
  box(ink,a-s*2.891,base+21.718,z,2.343,3.749,38.27)
  box(cold,a-s*1.497,base+21.769,z,1.433,1.691,26.832)
}

// Upright sides with diagonal shear couples. The long exchange alternates
// between valley and ridge pairs. On the heavier lift a much deeper web
// only leaves space for a single full-depth diagonal in each opening.
function brace(d:Yard,b:Span,s:number,a:number,z:number,k:number,w:number) {
  const {low,base,id}=b
  const {t,mid,box,fine}=d
  if(id===3) {
    separator(d,base,a,z,s)
    return
  }
  const x=a-15.784*s
  const foot=base+14.939,head=low-47.121,h=head-foot
  const sign=k%2===0?1:-1
  for(const e of id===1?sides:[sign]){
    const center=id===1?z+e*(h*.5+3.721):z
    const v=h*.5*(id===1?e*sign:e)
    const skin=id===1?d.lip:marine
    t.beam(skin,[x,foot,center-v],[x,head,center+v],8.418,14.744)
    if(mid){
      // Leave a step at each end of the wear strip so its closure
      // plate does not share the cut face of the structural member.
      const u=x+s*7.249,inset=Math.sign(v)*.323
      t.beam(basalt,[u,foot+.323,center-v+inset],[u,head-.323,center+v-inset],3.79,1.718)
      if(fine)t.beam(nickel,[u+s*.911,foot+.551,center-v+Math.sign(v)*.551],
        [u+s*.911,head-.551,center+v-Math.sign(v)*.551],1.117,.437)
    }
  }
  const m=(head+foot)*.5
  // Black louvre backs sit against the inner web, with physical
  // daylight between the exchange frames and the damper blades.
  cover(d,s,a,m,z,w-18.414,h-6.317,5.714,-26.18,-23.844,ink)
  const count=fine?7:mid?4:2
  for(let j=0;j<count;j++){
    const y=m+(h-11.184)*((j+.5)/count-.5)
    box(weld,a-s*23.567,y,z,2.877,1.39,w-31.496)
  }
}

// The centre of the upper shoulder is independent of shaft clearance.
// Rings clasp the round legs on either side of every bearing saddle.
function coil(d:Yard,b:Span,s:number,lo:number,hi:number) {
  const {x,id,p,low,base}=b
  const a=x+p*s,h=hi-lo,z=(lo+hi)*.5
  const {t,box,mid,fine}=d
  const n=Math.max(1,Math.round(h/116)), pitch=h/n
  const upper=id===3?low-38.67:low-47.416
  box(marine,a-s*19.243,upper,z,23.563,7.258,h+25.993)
  box(weld,a-s*9.571,upper,z,6.417,3.981,h+22.127)
  box(basalt,a-s*18.284,base+14.663,z,22.327,9.748,h+24.921)
  const cuts=fine?16:mid?12:8
  for(const [i,[drop,r]] of circuits[id-1].entries()){
    const y=low-drop,x=a-11.84*s
    const skin=i===0?nickel:(id===2||i===2)?d.service:d.lip
    t.pipe(skin,[x,y,lo-4.262],[x,y,hi+4.792],r,cuts)
    if(!mid)continue
    for(let j=0;j<=n;j++)for(const e of sides) {
      if((!j&&e<0)||(j===n&&e>0))continue
      const c=lo+j*pitch+e*16.318
      t.pipe(i===1?rescue:basalt,[x,y,c-2.179],[x,y,c+2.456],r+1.147,cuts)
      if(fine)t.pipe(zinc,[x,y,c-1.452],[x,y,c-.586],r+1.493,cuts)
    }
  }
  for(let i=0;i<=n;i++){
    yoke(d,b,s,a,lo+i*pitch,i===0||i===n)
    if(!i)continue
    const q=lo+(i-.5)*pitch
    brace(d,b,s,a,q,i,pitch)
    box(ink,a-s*7.218,base+14.862,q,2.231,4.154,pitch*.743)
    box(i===id?sodium:cold,a-s*5.872,base+14.574,q,1.262,1.588,pitch*.426)
  }
}

export function plant(d:Yard,b:Span) {
  for(const s of sides)for(const [lo,hi] of runs(b,s))coil(d,b,s,lo,hi)
}
