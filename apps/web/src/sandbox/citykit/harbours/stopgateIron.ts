import type { Yard } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { X, Y, Z } from '../../vessel/geometry'
import { seat, coat, web } from '../summits/section'
import { casting } from '../summits/copperCast'

export const centre=-1445.5
export const silt=metal.grit(0x50423c)
export const oxide=metal.enamel(0x78463a)
export const iron=metal.carbon(0x35383a)
export const haematite=metal.grit(0x664442)
export const blue=metal.enamel(0x344749)
export const zinc=metal.satin(0x71766e)
export const rod=metal.turned(0x8c8881)
export const oil=metal.elastic(0x171d1e)
export const safety=metal.amber(0xaa7540)
export const sodium=metal.optic(0xf8b266)
export const day=metal.optic(0xddecdf)

function journal(d:Yard,x:number,y:number,z:number,r:number) {
  const n=d.fine?24:d.mid?16:12,p=r*.68
  const turn=(m:typeof iron,points:[number,number][])=>d.t.turn(m,[x,y,z],points,n,[Z,X,Y])
  turn(oil,[[-.62,0],[-.62,r],[.91,r],[1.72,r-.81],[1.72,0]])
  turn(rod,[[1.28,0],[1.28,p],[2.32,p],[2.32,0]])
  if(!d.mid)return
  turn(iron,[[2.16,0],[2.16,p*.69],[2.87,p*.69],[2.87,0]])
  coat(d,zinc,[x-p*.45,x+p*.45,y-.57,y+.57,z+2.74,z+3.22],.34)
}

// The outer cylinder retracts the wing. Crosshead, polished ram and
// barrel all share an axis with the pivot above the roller guide.
export function lock(d:Yard,s:number,y:number,reverse:boolean) {
  const h=centre+s*155,u=centre+s*247,v=centre+s*69
  casting(d,reverse?iron:blue,h,y-19,y+19,197,-513.2,-504.67,9.7,1.71)
  coat(d,oil,[h-91,h+91,y-13.31,y+13.31,-504.91,-504.1],6.22)
  const n=d.fine?24:d.mid?16:12,z=-496.22
  const barrel=(x:number,m:typeof iron,a:number,b:number,r:number)=>{
    d.t.pipe(m,[x+s*a,y,z],[x+s*b,y,z],r,n)
  }
  barrel(v,rod,3,72,5.61)
  barrel(v,iron,61,67,8.21)
  barrel(v,s<0?oxide:blue,66.4,161,9.4)
  for(const a of [71,101,148]){
    barrel(v,zinc,a-3.4,a+3.4,10.41)
    const x=v+s*a
    seat(d,iron,[x-4,x+4,y-12.78,y+12.78,-506.15,-499.7],1.6)
    if(d.mid)barrel(v,rod,a-1.31,a+1.31,11.02)
  }
  barrel(v,iron,159,177,7.59)
  for(const [x,m] of [[u,iron],[v,reverse?oxide:blue]] as const){
    casting(d,m,x,y-16.73,y+16.73,28.2,-512.71,-487.7,6.91,2.02)
    journal(d,x,y,-487.7,9.34)
  }
  // Split clutch on the centre seal. The larger half alternates sides
  // down the gate so the two racks disengage without sharing a channel.
  const moving=reverse===(s>0)
  const r=centre+s*(moving?39.5:43.36)
  coat(d,iron,[r-18,r+18,y-8.61,y+8.61,-510.7,-494.12],4.15)
  const x=centre+s*(moving?19.9:27.9)
  casting(d,moving?oxide:blue,x,y-12.74,y+12.74,moving?53.1:36.3,-508.1,-485.25,7.37,2.08)
  const key=centre+s*30.5
  journal(d,key,y,-485.25,7.1)
  const p=centre+s*(moving?6.7:15.5)
  coat(d,safety,[p-2.81,p+2.81,y-7.51,y+7.51,-485.7,-484.63],1.15)
  if(!d.mid)return
  const strap=centre+s*119.46
  for(const k of [-1,1]){
    const b=y+k*15.04
    coat(d,rod,[strap-26.6,strap+26.6,b-1.38,b+1.38,-505.03,-503.62],.63)
    const x=centre+s*196
    d.t.pipe(k===1?iron:rod,[x-41,b,-501.64],[x+41,b,-501.64],1.24,8)
    for(const t of [-1,1]){
      const a=x+t*36
      coat(d,zinc,[a-1.71,a+1.71,b-2,b+2,-505.13,-501.2],.78)
    }
  }
}

// One machined post either side of the rail. The rear tie crosses
// into the sidewall well behind its exposed service chase.
export function jamb(d:Yard,s:number) {
  const u=centre+s*260
  seat(d,silt,[u-24,u+24,-327.64,29.26,-610,-495.51],11.12)
  casting(d,iron,u,-319,19,47.1,-528.62,-500.01,11.5,3.41)
  const e=centre+s*278
  coat(d,blue,[e-10.49,e+10.49,-316.61,8.74,-574.19,-539.13],6.33)
  const t=centre+s*268
  coat(d,oil,[t-11.3,t+11.3,-310,11,-501.31,-498.73],5.3)
  for(const j of [-1,1]){
    const p=t+j*6.22
    coat(d,zinc,[p-2.13,p+2.13,-301,3,-499.23,-493.62],1.31)
  }
  for(const y of [-306,-223,-137,-48]){
    casting(d,oxide,t,y-9.52,y+9.52,29.4,-500.48,-490,5.44,1.94)
    coat(d,iron,[t-8,t+8,y-4.99,y+4.99,-490.23,-488.42],1.62)
    coat(d,sodium,[t-4.37,t+4.37,y-.96,y+.96,-488.73,-487.76],.69)
  }
}

// A pair of stiffening flanges along a cut shear knee. The slope is a
// single 45° cut out of the plate, with no tilted room or screen.
export function knee(d:Yard,x:number,y:number,s:number) {
  const v:[number,number][]=[[x,y],[x+s*16.8,y],[x+s*48,y+31.2],
    [x+s*48,y+46.8],[x+s*46.8,y+46.8]]
  web(d,iron,s<0?v.reverse():v,-511.61,-505.45,zinc)
  if(d.mid)d.t.beam(zinc,[x+s*5,y+1.2,-505.81],[x+s*47,y+43.2,-505.81],1.7,1.91,.38)
}
