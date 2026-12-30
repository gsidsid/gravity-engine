import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { beacon, cast, jamb, legend, pad, slab, weld } from '../../fabric/armour'
import { brass, hatch, nickel, porcelain, rail, strip, tread } from '../lofts/fabric'
import { bays, lights, seams } from '../rangespan/joinery'
import { controlRoof } from './maintenance'
import { inland, returnWall } from '../reveal'

// The controllers look out through a single unobstructed band beneath the
// visor. Recess the support posts into the space between window panels.
// Each window has a mechanical shutter box and a row of sill heaters.
function watch(d:Yard,x:number,y:number,z:number,w:number){
  const {t,box,mid,fine}=d
  const count=Math.max(3,Math.round(w/41)), step=w/count
  box(ink,x,y,z+.31,w+2,16.84,1.98)
  box(d.lip,x,y-7.64,z+2.13,w+3.1,2.66,6.57)
  for(let i=0;i<count;i++){
    const a=x+(i-(count-1)*.5)*step
    lights(d,a,y+.16,z+1.53,step-3.82,12.15,true)
    box(i===0?d.feature:nickel,a-step*.5,y,z+3.24,2.96,16.44,7.22)
    box(i%3?d.alum:d.hull,a,y+7.52,z+3.49,step-.88,2.34,9.11)
    if(!mid)continue
    box(cast,a,y-6.71,z+4.83,step-4.73,1.86,5.49)
    box(i%5===1?d.fire:d.light,a,y-6.86,z+7.24,step-6.28,.376,1.34)
    if(!fine)continue
    for(const s of sides){
      const q=a+s*(step*.5-4.77)
      t.pipe(zinc,[q,y+7.39,z+7.68],[q,y+7.39,z+8.93],.731,9)
      t.pipe(brass,[q,y+7.39,z+8.71],[q,y+7.39,z+9.12],.431,6)
    }
  }
  box(d.feature,x+w*.5,y,z+3.24,2.96,16.44,7.22)
}

// Lower level is sector planning and radar processing. The open sight
// deck sits on top of the darker mechanical storey, with an exposed
// service balcony facing the landing line. All units in metres.
// Reserve +18m per side from the cabin plan. Roof is y + 92.
export function control(d:Yard,x:number,y:number,z:number,w:number,v:number,name:string) {
  const {box,mid,fine,t}=d, a=w*.5,b=v*.5
  pad(d,x,z,w-72,v-48,y-.39,y+14.72,27,cast,1.12)
  pad(d,x,z,w-19,v-21,y+11.54,y+41.57,31,d.hull,2.21)
  pad(d,x,z,w+12,v+6,y+38.93,y+47.46,37,d.spine,2.03)
  pad(d,x,z,w-38,v-30,y+45.37,y+64.21,23,d.service,1.64)
  pad(d,x,z,w,v,y+61.36,y+82.32,29,rib,1.84)
  pad(d,x,z,w+32,v+31,y+79.64,y+86.77,39,d.alum,2.11)
  pad(d,x,z,w+3,v+7,y+84.32,y+92,31,d.service,1.76)
  controlRoof(d,x,y+92,z,w,v)
  const rear=inland(d,x,z-b)
  watch(d,x,y+70.62,z+b,w-68)
  watch(rear,0,y+70.62,0,w-71)
  bays(rear,0,y+26.17,-10.5,w-97,22.63,Math.round((w-97)/59),4)
  seams(rear,0,y+54.95,-15,w-101,12.83,Math.round((w-101)/51))
  for(const s of [-1,1] as const){
    const side=returnWall(d,x+a*s,z,s)
    bays(side,0,y+25.61,-9.5,v-92,22.18,Math.max(2,Math.floor((v-92)/54)),3)
    watch(side,0,y+70.62,0,v-69)
    seams(side,0,y+54.19,-19,v-93,11.81,3)
    const length=a-122
    bays(d,x+s*(a-50-length*.5),y+25.76,z+b-10.5,length,21.76,Math.ceil(length/54),1)
    beacon(d,x+s*(a-21),y+86.6,z+b-12,1.86,2+s)
    d.g.lamp([x+s*(a-62),y+80.13,z+b+11.53],d.light[0],8.41,3.4)
    box(d.feature,x+s*(a-77),y+83.14,z+b+15.49,88,2.96,1.47)
    box(d.light,x+s*(a-77),y+82.62,z+b+16.03,72,.87,1.14)
    if(!mid)continue
    for(let i=0;i<4;i++){
      const q=x+s*(a-56-i*15.2)
      box(nickel,q,y+7.63,z,8.36,14.14,v-79,.72)
      box(ink,q,y+.68,z,6.55,3.83,v-96)
      box(d.fire,q,y-1.1,z,1.32,.631,v-134)
    }
  }
  const p=y+25.77,f=z+b-10.5
  slab(d,[x,p,139,24.31,5.73],f-.42,f+4.1,ink,1.14)
  jamb(d,[x,p,137,23.8,5.17],f+3.19,3.81,1.41,d.lip)
  legend(d.mid ? d : {...d,mid:true},name,x,p,f+4.122,118,13.54,porcelain)

  // This walk remains outside the visual field of the tower controllers.
  // Both airlocks open directly onto it. The centre drain and bracket
  // shadows keep the ribbon readable from underneath the overhang.
  const front=z+b-15
  box(tread,x,y+49.21,front+4.91,w-103,4.32,16.62)
  const nk=Math.floor((w-180)/32)
  for(let i=0;i<nk;i++){
    const q=x+(i-(nk-1)*.5)*(w-180)/nk
    lights(d,q,y+55.8,front+.26,(w-180)/nk-3.78,4.871)
  }
  if(!mid)return
  const length=w-118, n=Math.round(length/28)
  for(let i=0;i<n;i++){
    const q=x+(i-(n-1)*.5)*length/n
    box(i%5===1?d.feature:nickel,q,y+49.33,front+13.42,length/n-.78,3.01,2.21)
    if(!fine)continue
    t.pipe(weld,[q,y+49.3,front+14.12],[q,y+49.3,front+15.14],.82,10)
    t.pipe(zinc,[q,y+49.3,front+15.04],[q,y+49.3,front+15.62],.457,6)
  }
  for(const s of sides){
    hatch(d,x+s*(a-74),y+51.37,front,'A')
    strip(d,x+s*(a-74),y+57.46,front+.29,14.84,d.light)
  }
  rail(d,x-a+54,x+a-54,y+51.37,front+11.94)
}

// A pair of vertical safety stripes frames the extraction riser. The
// split alloy spine can be unbolted one storey at a time. A wider inset
// is used wherever the utility pipes change over between pressure zones.
export function riser(d:Yard,x:number,y:number,z:number,w:number,h:number,count:number) {
  const {box,mid,fine,t}=d
  slab(d,[x,y,w,h,Math.min(w*.18,11.42)],z-1.3,z+6.61,d.spine,2.84,nickel)
  const pitch=(h-22)/count
  box(ink,x,y,z+7.4,w*.648,h-12,4.42)
  for(const s of sides){
    const a=x+s*w*.402
    box(d.hull,a,y,z+7.14,w*.14,h-13.82,5.23)
    box(d.feature,a,y-h*.12,z+9.76,w*.078,h*.534,1.38)
    if(!mid)continue
    const q=x+s*w*.163
    t.pipe(s===1?brass:nickel,[q,y-h*.5+8,z+10.14],[q,y+h*.5-8,z+10.14],w*.085,12)
  }
  for(let j=0;j<count;j++){
    const p=y+(j-(count-1)*.5)*pitch
    const wide=j%5===0
    box(wide?d.service:d.lip,x,p,z+10.52,w*.749,wide?15.41:6.73,9.4,mid?.84:0)
    if(!mid)continue
    box(ink,x,p,z+14.93,w*.553,4.68,1.61)
    box(wide?d.light:d.fire,x,p,z+15.73,w*.386,1.63,1.05)
    if(!fine)continue
    for(const s of sides){
      const q=x+s*w*.321
      t.pipe(weld,[q,p,z+14.43],[q,p,z+16.3],1.396,12)
      t.pipe(zinc,[q,p,z+15.93],[q,p,z+16.88],.791,6)
    }
  }
}
