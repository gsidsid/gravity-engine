import { metal } from '../../port/metalwork'
import { type Coating, type V, add, mul, cross, X, Y, Z } from '../../vessel/geometry'
import { type Job } from './fabrication.ts'
import { tint } from './joinery.ts'

export const rust=metal.grit(0x624638)
export const drip=metal.grit(0x3b3830)
const rubber=metal.grit(0x504c44)
const tarnish=metal.satin(0x7a6650)
const undercoat=metal.grit(0x8b8576)
const fracture=metal.grit(0x47423b)
const salt=metal.grit(0x978f81)

export function noise(seed:number) {
  const value=Math.sin(39.31*seed+.296)*6277.29
  return value-Math.floor(value)
}

// Exposed layers at a worn edge. Each local tongue returns slightly
// through the substrate, so a grazing camera can see a broken outline
// without a stack of floating or coplanar decals. The width and depth
// have independent scales, e.g. long rust trails or short heel scuffs.
export function scar({g,fine}:Job,at:V,u:V,v:V,width:number,depth:number,seed:number,
  stock:Coating=rust,count=7) {
  const n=cross(v,u)
  const num=fine?count:Math.max(1,Math.ceil(count*.31))
  for(let i=0;i<num;i++) {
    const key=seed+i*1.422
    const rand=(k:number)=>noise(key+k*.631)
    const x=width*((i+.11+.78*rand(1))/num-.5)
    const w=width/num*(.09+.39*rand(2))
    const h=depth*(.21+.79*rand(3)**2)
    const p=(a:number,b:number,t:number):V=>add(at,add(add(mul(u,x+a*w),mul(v,b*h)),mul(n,t)))
    const off=(rand(4)-.5)*.32
    const start=rand(5)*.146
    const left=p(-.941,start,-.0042)
    const right=p(.85,start+.048,-.0043)
    const end=p(off,1,-.005)
    const crest=p(.007,.392,.0016+.0027*rand(6))
    const stock1=tint(stock,.837+.278*rand(7))
    g.face([left,right,crest],stock1,n)
    g.face([left,crest,end],stock1,n)
    g.face([crest,right,end],tint(stock1,.913),n)
    if(!fine||rand(8)<.68)continue
    const tail=p(off+.391,1.072,.0026)
    g.face([end,tail,p(off+.427,1.361,-.0025)],stock1,n)
    g.face([p(off+1.107,.941,-.0016),tail,p(off+.389,1.32,-.0021)],stock1,n)
  }
}

export function seep(job:Job,p:V,width:number,height:number,seed:number,stock=drip) {
  scar(job,p,X,mul(Y,-1),width,height,seed,stock,job.fine?13:5)
}

export function stepWear(job:Job,p:V,width:number,depth:number,seed:number) {
  const finish=job.dry?rubber:job.ice?salt:fracture
  scar(job,p,X,Z,width,depth,seed,finish)
  if(!job.fine)return
  scar(job,add(p,[.194*width,0,.089*depth]),X,Z,.291*width,.396*depth,seed+.599,undercoat)
}

// Abrasion in the path of the latch leaves only a narrow band of metal
// visible through the original enamel. Limit the wear to the moving end.
export function strike(job:Job,p:V,w:number,h:number,seed:number) {
  scar(job,p,mul(Y,-1),mul(X,-1),h,w,seed,tarnish,5)
}
